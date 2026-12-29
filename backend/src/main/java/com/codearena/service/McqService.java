package com.codearena.service;

import com.codearena.dto.AdminMcqQuestionRequest;
import com.codearena.dto.AdminMcqQuestionResponse;
import com.codearena.dto.McqAnswerResultResponse;
import com.codearena.dto.McqAttemptAnswerItemRequest;
import com.codearena.dto.McqAttemptCreateRequest;
import com.codearena.dto.McqAttemptCreatedResponse;
import com.codearena.dto.McqAttemptDetailResponse;
import com.codearena.dto.McqAttemptQuestionResultResponse;
import com.codearena.dto.McqAttemptSubmitRequest;
import com.codearena.dto.McqAttemptSummaryResponse;
import com.codearena.dto.McqQuestionPublicResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.TopicResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.McqAttempt;
import com.codearena.entity.McqAttemptAnswer;
import com.codearena.entity.McqOption;
import com.codearena.entity.McqQuestion;
import com.codearena.entity.Subject;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.entity.UserMcqSolve;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.McqAttemptAnswerRepository;
import com.codearena.repository.McqAttemptRepository;
import com.codearena.repository.McqQuestionRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.UserMcqSolveRepository;
import com.codearena.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Handles student MCQ practice, server-side evaluation, anti-XP-farming first-solve rewards,
 * quiz attempt lifecycle, and ROLE_ADMIN question management with audit logging.
 */
@Service
public class McqService {

	private static final int MAX_PAGE_SIZE = 50;

	private final McqQuestionRepository questionRepository;
	private final McqAttemptRepository attemptRepository;
	private final McqAttemptAnswerRepository answerRepository;
	private final UserMcqSolveRepository solveRepository;
	private final SubjectRepository subjectRepository;
	private final UserRepository userRepository;
	private final TopicService topicService;
	private final AdminAuditService adminAuditService;
	private final TransactionTemplate writeTx;
	private XpLedgerService xpLedgerService;

	@Autowired(required = false)
	public void setXpLedgerService(XpLedgerService xpLedgerService) {
		this.xpLedgerService = xpLedgerService;
	}

	public McqService(
			McqQuestionRepository questionRepository,
			McqAttemptRepository attemptRepository,
			McqAttemptAnswerRepository answerRepository,
			UserMcqSolveRepository solveRepository,
			SubjectRepository subjectRepository,
			UserRepository userRepository,
			TopicService topicService,
			AdminAuditService adminAuditService,
			PlatformTransactionManager transactionManager
	) {
		this.questionRepository = questionRepository;
		this.attemptRepository = attemptRepository;
		this.answerRepository = answerRepository;
		this.solveRepository = solveRepository;
		this.subjectRepository = subjectRepository;
		this.userRepository = userRepository;
		this.topicService = topicService;
		this.adminAuditService = adminAuditService;
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	// ==========================================
	// STUDENT READ ENDPOINTS (NO ANSWER LEAKAGE)
	// ==========================================

	@Transactional(readOnly = true)
	public PagedResponse<McqQuestionPublicResponse> listPublishedQuestions(
			String authenticatedEmail,
			String subjectSlug,
			String topicSlug,
			String difficultyParam,
			int page,
			int size
	) {
		User user = requireActiveUser(authenticatedEmail);
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		String normalizedSubject = trimToNull(subjectSlug);
		String normalizedTopic = trimToNull(topicSlug);
		Difficulty difficulty = parseOptionalDifficulty(difficultyParam);

		Page<McqQuestion> result = questionRepository.searchPublishedQuestions(
				normalizedSubject,
				normalizedTopic,
				difficulty,
				PageRequest.of(safePage, safeSize)
		);

		List<Long> ids = result.getContent().stream().map(McqQuestion::getId).toList();
		Set<Long> solvedIds = ids.isEmpty()
				? Set.of()
				: solveRepository.findSolvedQuestionIds(user.getId(), ids);

		List<McqQuestionPublicResponse> items = result.getContent()
				.stream()
				.map(q -> toPublicResponse(q, solvedIds.contains(q.getId())))
				.toList();

		return new PagedResponse<>(
				items,
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	@Transactional(readOnly = true)
	public McqQuestionPublicResponse getPublishedQuestion(String authenticatedEmail, Long questionId) {
		User user = requireActiveUser(authenticatedEmail);
		McqQuestion question = questionRepository.findPublishedById(questionId)
				.orElseThrow(() -> new ResourceNotFoundException("MCQ question not found."));
		boolean solved = solveRepository.existsByUserIdAndQuestionId(user.getId(), question.getId());
		return toPublicResponse(question, solved);
	}

	// ==========================================
	// STUDENT SINGLE ANSWER SUBMISSION
	// ==========================================

	/**
	 * Runs inside a fresh REQUIRES_NEW transaction per DbConflictRetry attempt so any transient
	 * TiDB/MySQL write conflict (9007, 40001, 1205, 1213) fully rolls back before retrying.
	 * Uses the managed pessimistic-locked user entity directly instead of clearing the persistence
	 * context mid-transaction.
	 */
	public McqAnswerResultResponse submitSingleAnswer(
			String authenticatedEmail,
			Long questionId,
			String rawSelectedOption
	) {
		McqOption selected = McqOption.fromInput(rawSelectedOption);
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			User user = requireActiveUser(authenticatedEmail);
			// Acquire pessimistic lock on user row to serialize concurrent XP awards safely.
			User lockedUser = userRepository.findActiveByIdForUpdate(user.getId())
					.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));

			McqQuestion question = questionRepository.findPublishedById(questionId)
					.orElseThrow(() -> new ResourceNotFoundException("MCQ question not found."));

			boolean correct = question.getCorrectOption() == selected;
			Instant now = Instant.now();

			int xpAwarded = 0;
			boolean newlySolved = false;
			if (correct && !solveRepository.existsByUserIdAndQuestionId(lockedUser.getId(), question.getId())) {
				xpAwarded = Math.max(0, question.getXpReward() != null ? question.getXpReward() : 0);
				newlySolved = true;
			}

			McqAttempt attempt = new McqAttempt();
			attempt.setUser(lockedUser);
			attempt.setSubject(question.getSubject());
			attempt.setTopic(question.getTopic());
			attempt.setTotalQuestions(1);
			attempt.setCorrectCount(correct ? 1 : 0);
			attempt.setIncorrectCount(correct ? 0 : 1);
			attempt.setScorePercent(correct ? new BigDecimal("100.00") : new BigDecimal("0.00"));
			attempt.setXpAwarded(xpAwarded);
			attempt.setStartedAt(now);
			attempt.setSubmittedAt(now);
			McqAttempt savedAttempt = attemptRepository.saveAndFlush(attempt);

			McqAttemptAnswer answer = new McqAttemptAnswer();
			answer.setAttempt(savedAttempt);
			answer.setQuestion(question);
			answer.setSelectedOption(selected);
			answer.setCorrect(correct);
			answerRepository.saveAndFlush(answer);

			if (newlySolved) {
				UserMcqSolve solve = new UserMcqSolve();
				solve.setUser(lockedUser);
				solve.setQuestion(question);
				solve.setXpAwarded(xpAwarded);
				solve.setSolvedAt(now);
				UserMcqSolve savedSolve = solveRepository.saveAndFlush(solve);
				if (xpAwarded > 0) {
					if (xpLedgerService != null) {
						xpLedgerService.recordSolveXp(
								lockedUser,
								question.getSubject(),
								XpLedgerService.ACTIVITY_MCQ_PRACTICE_SOLVE,
								XpLedgerService.SOURCE_MCQ_SOLVE,
								savedSolve.getId(),
								"MCQ_ATTEMPT",
								savedAttempt.getId(),
								"mcq-" + question.getId(),
								snippet(question.getQuestionText(), 120),
								xpAwarded,
								"First correct MCQ practice answer",
								now
						);
					}
					int currentXp = lockedUser.getTotalXp() != null ? lockedUser.getTotalXp() : 0;
					lockedUser.setTotalXp(currentXp + xpAwarded);
					userRepository.saveAndFlush(lockedUser);
				}
			}

			return new McqAnswerResultResponse(
					savedAttempt.getId(),
					question.getId(),
					selected,
					correct,
					question.getCorrectOption(),
					question.getExplanation(),
					xpAwarded,
					newlySolved,
					now
			);
		}));
	}

	// ==========================================
	// STUDENT QUIZ ATTEMPTS
	// ==========================================

	@Transactional
	public McqAttemptCreatedResponse createAttempt(String authenticatedEmail, McqAttemptCreateRequest request) {
		User user = requireActiveUser(authenticatedEmail);
		String normalizedSubject = request.subjectSlug().trim().toLowerCase(Locale.ROOT);
		Subject subject = subjectRepository.findBySlugAndActiveTrue(normalizedSubject)
				.filter(Subject::isAvailableToStudents)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + request.subjectSlug()));

		Topic topic = null;
		String normalizedTopic = trimToNull(request.topicSlug());
		if (normalizedTopic != null) {
			TopicResponse found = topicService.getPublishedTopicBySlug(normalizedTopic, subject.getSlug());
			topic = topicService.resolveOptionalTopicForSubject(found.id(), subject.getId());
		}

		if (request.questionIds() == null || request.questionIds().isEmpty()) {
			throw new IllegalArgumentException("At least one question ID is required.");
		}
		if (request.questionIds().stream().anyMatch(Objects::isNull)) {
			throw new IllegalArgumentException("Question IDs must not contain null values.");
		}
		List<Long> uniqueIds = new ArrayList<>(new LinkedHashSet<>(request.questionIds()));
		if (uniqueIds.size() != request.questionIds().size()) {
			throw new IllegalArgumentException("Duplicate question IDs are not allowed in an attempt.");
		}

		List<McqQuestion> foundQuestions = questionRepository.findAllPublishedByIdIn(uniqueIds);
		if (foundQuestions.size() != uniqueIds.size()) {
			throw new ResourceNotFoundException("One or more requested MCQ questions are unavailable or unpublished.");
		}

		Map<Long, McqQuestion> byId = foundQuestions.stream()
				.collect(Collectors.toMap(McqQuestion::getId, q -> q));
		List<McqQuestion> orderedQuestions = new ArrayList<>();
		for (Long qId : uniqueIds) {
			McqQuestion q = byId.get(qId);
			if (!q.getSubject().getId().equals(subject.getId())) {
				throw new IllegalArgumentException("All questions in an attempt must belong to subject '" + subject.getSlug() + "'.");
			}
			if (topic != null && (q.getTopic() == null || !q.getTopic().getId().equals(topic.getId()))) {
				throw new IllegalArgumentException("All questions in an attempt must belong to topic '" + topic.getSlug() + "'.");
			}
			orderedQuestions.add(q);
		}

		Instant now = Instant.now();
		McqAttempt attempt = new McqAttempt();
		attempt.setUser(user);
		attempt.setSubject(subject);
		attempt.setTopic(topic);
		attempt.setTotalQuestions(orderedQuestions.size());
		attempt.setCorrectCount(0);
		attempt.setIncorrectCount(0);
		attempt.setScorePercent(new BigDecimal("0.00"));
		attempt.setXpAwarded(0);
		attempt.setStartedAt(now);
		McqAttempt savedAttempt = attemptRepository.save(attempt);

		for (McqQuestion q : orderedQuestions) {
			McqAttemptAnswer row = new McqAttemptAnswer();
			row.setAttempt(savedAttempt);
			row.setQuestion(q);
			answerRepository.save(row);
		}

		Set<Long> solvedIds = solveRepository.findSolvedQuestionIds(user.getId(), uniqueIds);
		List<McqQuestionPublicResponse> publicQuestions = orderedQuestions.stream()
				.map(q -> toPublicResponse(q, solvedIds.contains(q.getId())))
				.toList();

		return new McqAttemptCreatedResponse(
				savedAttempt.getId(),
				subject.getSlug(),
				subject.getName(),
				topic != null ? topic.getSlug() : null,
				topic != null ? topic.getName() : null,
				orderedQuestions.size(),
				now,
				publicQuestions
		);
	}

	/**
	 * Submits answers for an existing quiz attempt inside a fresh REQUIRES_NEW transaction per
	 * DbConflictRetry attempt. Policy: students may finish an already-started attempt even if an
	 * admin later unpublishes one of its questions; ownership and confidentiality remain enforced.
	 * Updates attempt answers, attempt summary, solve rows, and the managed locked user's XP in
	 * one atomic transaction without clearing the Hibernate persistence context.
	 */
	public McqAttemptDetailResponse submitAttempt(
			String authenticatedEmail,
			Long attemptId,
			McqAttemptSubmitRequest request
	) {
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			User user = requireActiveUser(authenticatedEmail);
			// Serialize concurrent submissions on the same user first, then lock the attempt row.
			User lockedUser = userRepository.findActiveByIdForUpdate(user.getId())
					.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));

			McqAttempt attempt = attemptRepository.findOwnedByIdForUpdate(attemptId, lockedUser.getId())
					.orElseThrow(() -> new ResourceNotFoundException("MCQ attempt not found."));
			if (attempt.getSubmittedAt() != null) {
				throw new DuplicateResourceException("This MCQ attempt has already been submitted.");
			}

			List<McqAttemptAnswer> attemptAnswers = answerRepository.findByAttemptIdWithQuestions(attempt.getId());
			Map<Long, McqAttemptAnswer> byQuestionId = attemptAnswers.stream()
					.collect(Collectors.toMap(a -> a.getQuestion().getId(), a -> a, (a, b) -> a, LinkedHashMap::new));

			Map<Long, McqOption> submittedOptions = new LinkedHashMap<>();
			for (McqAttemptAnswerItemRequest item : request.answers()) {
				if (submittedOptions.containsKey(item.questionId())) {
					throw new IllegalArgumentException("Duplicate answer supplied for question ID " + item.questionId() + ".");
				}
				if (!byQuestionId.containsKey(item.questionId())) {
					throw new IllegalArgumentException("Question ID " + item.questionId() + " does not belong to this attempt.");
				}
				submittedOptions.put(item.questionId(), McqOption.fromInput(item.selectedOption()));
			}

			int total = attemptAnswers.size();
			int correctCount = 0;
			int incorrectCount = 0;
			int totalXpAwarded = 0;
			Instant now = Instant.now();

			List<McqAttemptAnswer> sortedForXp = new ArrayList<>(attemptAnswers);
			sortedForXp.sort(Comparator.comparing(a -> a.getQuestion().getId()));
			List<UserMcqSolve> newSolves = new ArrayList<>();

			for (McqAttemptAnswer row : sortedForXp) {
				McqQuestion q = row.getQuestion();
				McqOption chosen = submittedOptions.get(q.getId());
				boolean isCorrect = chosen != null && chosen == q.getCorrectOption();
				row.setSelectedOption(chosen);
				row.setCorrect(isCorrect);

				if (isCorrect) {
					correctCount += 1;
					if (!solveRepository.existsByUserIdAndQuestionId(lockedUser.getId(), q.getId())) {
						int reward = Math.max(0, q.getXpReward() != null ? q.getXpReward() : 0);
						UserMcqSolve solve = new UserMcqSolve();
						solve.setUser(lockedUser);
						solve.setQuestion(q);
						solve.setXpAwarded(reward);
						solve.setSolvedAt(now);
						newSolves.add(solve);
						totalXpAwarded += reward;
					}
				} else {
					incorrectCount += 1;
				}
			}

			// Persist answers and attempt summary before solve records & XP update.
			answerRepository.saveAllAndFlush(sortedForXp);

			BigDecimal scorePercent = total > 0
					? BigDecimal.valueOf(correctCount)
							.multiply(BigDecimal.valueOf(100))
							.divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP)
					: new BigDecimal("0.00");

			attempt.setTotalQuestions(total);
			attempt.setCorrectCount(correctCount);
			attempt.setIncorrectCount(incorrectCount);
			attempt.setScorePercent(scorePercent);
			attempt.setXpAwarded(totalXpAwarded);
			attempt.setSubmittedAt(now);
			McqAttempt savedAttempt = attemptRepository.saveAndFlush(attempt);

			if (!newSolves.isEmpty()) {
				List<UserMcqSolve> savedSolves = solveRepository.saveAllAndFlush(newSolves);
				if (xpLedgerService != null) {
					String actType = total == 1
							? XpLedgerService.ACTIVITY_MCQ_PRACTICE_SOLVE
							: XpLedgerService.ACTIVITY_MCQ_QUIZ_SOLVE;
					String reasonPrefix = total == 1
							? "First correct MCQ practice answer"
							: "First correct answer in MCQ quiz #" + savedAttempt.getId();
					for (UserMcqSolve s : savedSolves) {
						if (s.getXpAwarded() != null && s.getXpAwarded() > 0) {
							McqQuestion sq = s.getQuestion();
							xpLedgerService.recordSolveXp(
									lockedUser,
									sq.getSubject(),
									actType,
									XpLedgerService.SOURCE_MCQ_SOLVE,
									s.getId(),
									"MCQ_ATTEMPT",
									savedAttempt.getId(),
									"mcq-" + sq.getId(),
									snippet(sq.getQuestionText(), 120),
									s.getXpAwarded(),
									reasonPrefix,
									now
							);
						}
					}
				}
			}
			if (totalXpAwarded > 0) {
				int currentXp = lockedUser.getTotalXp() != null ? lockedUser.getTotalXp() : 0;
				lockedUser.setTotalXp(currentXp + totalXpAwarded);
				userRepository.saveAndFlush(lockedUser);
			}

			return buildAttemptDetail(savedAttempt, attemptAnswers, lockedUser.getId());
		}));
	}

	@Transactional(readOnly = true)
	public List<McqAttemptSummaryResponse> getAttemptHistory(String authenticatedEmail) {
		User user = requireActiveUser(authenticatedEmail);
		return attemptRepository.findByUserIdOrderByStartedAtDesc(user.getId())
				.stream()
				.map(this::toAttemptSummary)
				.toList();
	}

	@Transactional(readOnly = true)
	public McqAttemptDetailResponse getOwnedAttempt(String authenticatedEmail, Long attemptId) {
		User user = requireActiveUser(authenticatedEmail);
		McqAttempt attempt = attemptRepository.findOwnedById(attemptId, user.getId())
				.orElseThrow(() -> new ResourceNotFoundException("MCQ attempt not found."));
		List<McqAttemptAnswer> rows = answerRepository.findByAttemptIdWithQuestions(attempt.getId());
		return buildAttemptDetail(attempt, rows, user.getId());
	}

	// ==========================================
	// ADMIN MCQ MANAGEMENT
	// ==========================================

	@Transactional(readOnly = true)
	public PagedResponse<AdminMcqQuestionResponse> searchAdminQuestions(
			Long subjectId,
			Long topicId,
			Difficulty difficulty,
			Boolean published,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);

		Page<McqQuestion> result = questionRepository.searchAdminQuestions(
				subjectId,
				topicId,
				difficulty,
				published,
				PageRequest.of(safePage, safeSize)
		);

		return new PagedResponse<>(
				result.getContent().stream().map(this::toAdminResponse).toList(),
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	@Transactional(readOnly = true)
	public AdminMcqQuestionResponse getAdminQuestion(Long questionId) {
		McqQuestion q = questionRepository.findByIdWithSubjectAndTopic(questionId)
				.orElseThrow(() -> new ResourceNotFoundException("MCQ question not found."));
		return toAdminResponse(q);
	}

	@Transactional
	public AdminMcqQuestionResponse createQuestion(String adminEmail, AdminMcqQuestionRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));
		Topic topic = topicService.resolveOptionalTopicForSubject(request.topicId(), subject.getId());

		McqOption correctOption = McqOption.fromInput(request.correctOption());
		String explanation = trimToNull(request.explanation());
		boolean publish = Boolean.TRUE.equals(request.published());
		if (publish && explanation == null) {
			throw new IllegalArgumentException("Explanation is required before publishing an MCQ question.");
		}

		McqQuestion q = new McqQuestion();
		q.setSubject(subject);
		q.setTopic(topic);
		q.setDifficulty(request.difficulty());
		q.setQuestionText(request.questionText().trim());
		q.setOptionA(request.optionA().trim());
		q.setOptionB(request.optionB().trim());
		q.setOptionC(request.optionC().trim());
		q.setOptionD(request.optionD().trim());
		q.setCorrectOption(correctOption);
		q.setExplanation(explanation);
		q.setXpReward(request.xpReward());
		q.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : 0);
		q.setPublished(publish);
		q.setUpdatedAt(Instant.now());

		McqQuestion saved = questionRepository.save(q);
		adminAuditService.recordAction(
				admin,
				"MCQ_CREATED",
				"MCQ_QUESTION",
				saved.getId(),
				"subjectId=" + subject.getId() + ",published=" + saved.getPublished()
		);
		return toAdminResponse(saved);
	}

	@Transactional
	public AdminMcqQuestionResponse updateQuestion(
			String adminEmail,
			Long questionId,
			AdminMcqQuestionRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		McqQuestion q = questionRepository.findByIdWithSubjectAndTopic(questionId)
				.orElseThrow(() -> new ResourceNotFoundException("MCQ question not found."));

		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));
		Topic topic = topicService.resolveOptionalTopicForSubject(request.topicId(), subject.getId());

		McqOption correctOption = McqOption.fromInput(request.correctOption());
		String explanation = trimToNull(request.explanation());
		boolean nextPublished = request.published() != null ? request.published() : Boolean.TRUE.equals(q.getPublished());
		if (nextPublished && explanation == null) {
			throw new IllegalArgumentException("Explanation is required before publishing an MCQ question.");
		}

		q.setSubject(subject);
		q.setTopic(topic);
		q.setDifficulty(request.difficulty());
		q.setQuestionText(request.questionText().trim());
		q.setOptionA(request.optionA().trim());
		q.setOptionB(request.optionB().trim());
		q.setOptionC(request.optionC().trim());
		q.setOptionD(request.optionD().trim());
		q.setCorrectOption(correctOption);
		q.setExplanation(explanation);
		q.setXpReward(request.xpReward());
		if (request.displayOrder() != null) {
			q.setDisplayOrder(request.displayOrder());
		}
		q.setPublished(nextPublished);
		q.setUpdatedAt(Instant.now());

		McqQuestion saved = questionRepository.save(q);
		adminAuditService.recordAction(
				admin,
				"MCQ_EDITED",
				"MCQ_QUESTION",
				saved.getId(),
				"subjectId=" + subject.getId() + ",published=" + saved.getPublished()
		);
		return toAdminResponse(saved);
	}

	@Transactional
	public AdminMcqQuestionResponse setQuestionPublished(String adminEmail, Long questionId, boolean published) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		McqQuestion q = questionRepository.findByIdWithSubjectAndTopic(questionId)
				.orElseThrow(() -> new ResourceNotFoundException("MCQ question not found."));

		if (published && trimToNull(q.getExplanation()) == null) {
			throw new IllegalArgumentException("Explanation is required before publishing an MCQ question.");
		}

		q.setPublished(published);
		q.setUpdatedAt(Instant.now());

		McqQuestion saved = questionRepository.save(q);
		adminAuditService.recordAction(
				admin,
				published ? "MCQ_PUBLISHED" : "MCQ_UNPUBLISHED",
				"MCQ_QUESTION",
				saved.getId(),
				"subjectId=" + saved.getSubject().getId()
		);
		return toAdminResponse(saved);
	}

	// ==========================================
	// MAPPERS & HELPERS
	// ==========================================

	private McqAttemptDetailResponse buildAttemptDetail(
			McqAttempt attempt,
			List<McqAttemptAnswer> rows,
			Long userId
	) {
		boolean submitted = attempt.getSubmittedAt() != null;
		Subject s = attempt.getSubject();
		Topic t = attempt.getTopic();

		if (!submitted) {
			List<Long> qIds = rows.stream().map(r -> r.getQuestion().getId()).toList();
			Set<Long> solvedIds = qIds.isEmpty() ? Set.of() : solveRepository.findSolvedQuestionIds(userId, qIds);
			List<McqQuestionPublicResponse> questions = rows.stream()
					.map(r -> toPublicResponse(r.getQuestion(), solvedIds.contains(r.getQuestion().getId())))
					.toList();
			return new McqAttemptDetailResponse(
					attempt.getId(),
					s.getSlug(),
					s.getName(),
					t != null ? t.getSlug() : null,
					t != null ? t.getName() : null,
					attempt.getTotalQuestions(),
					0,
					0,
					new BigDecimal("0.00"),
					0,
					attempt.getStartedAt(),
					null,
					false,
					questions,
					List.of()
			);
		}

		List<McqAttemptQuestionResultResponse> results = rows.stream()
				.map(r -> {
					McqQuestion q = r.getQuestion();
					return new McqAttemptQuestionResultResponse(
							q.getId(),
							q.getQuestionText(),
							q.getOptionA(),
							q.getOptionB(),
							q.getOptionC(),
							q.getOptionD(),
							r.getSelectedOption(),
							Boolean.TRUE.equals(r.getCorrect()),
							q.getCorrectOption(),
							q.getExplanation()
					);
				})
				.toList();

		return new McqAttemptDetailResponse(
				attempt.getId(),
				s.getSlug(),
				s.getName(),
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				attempt.getTotalQuestions(),
				attempt.getCorrectCount(),
				attempt.getIncorrectCount(),
				attempt.getScorePercent(),
				attempt.getXpAwarded(),
				attempt.getStartedAt(),
				attempt.getSubmittedAt(),
				true,
				List.of(),
				results
		);
	}

	private McqAttemptSummaryResponse toAttemptSummary(McqAttempt attempt) {
		Subject s = attempt.getSubject();
		Topic t = attempt.getTopic();
		return new McqAttemptSummaryResponse(
				attempt.getId(),
				s.getSlug(),
				s.getName(),
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				attempt.getTotalQuestions(),
				attempt.getCorrectCount(),
				attempt.getIncorrectCount(),
				attempt.getScorePercent(),
				attempt.getXpAwarded(),
				attempt.getStartedAt(),
				attempt.getSubmittedAt(),
				attempt.getSubmittedAt() != null
		);
	}

	private McqQuestionPublicResponse toPublicResponse(McqQuestion q, boolean solved) {
		Subject s = q.getSubject();
		Topic t = q.getTopic();
		return new McqQuestionPublicResponse(
				q.getId(),
				s.getId(),
				s.getSlug(),
				s.getName(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				q.getDifficulty(),
				q.getQuestionText(),
				q.getOptionA(),
				q.getOptionB(),
				q.getOptionC(),
				q.getOptionD(),
				q.getXpReward(),
				q.getDisplayOrder(),
				solved
		);
	}

	private AdminMcqQuestionResponse toAdminResponse(McqQuestion q) {
		Subject s = q.getSubject();
		Topic t = q.getTopic();
		return new AdminMcqQuestionResponse(
				q.getId(),
				s.getId(),
				s.getSlug(),
				s.getName(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				q.getDifficulty(),
				q.getQuestionText(),
				q.getOptionA(),
				q.getOptionB(),
				q.getOptionC(),
				q.getOptionD(),
				q.getCorrectOption(),
				q.getExplanation(),
				q.getXpReward(),
				q.getDisplayOrder(),
				Boolean.TRUE.equals(q.getPublished()),
				q.getCreatedAt(),
				q.getUpdatedAt()
		);
	}

	private User requireActiveUser(String authenticatedEmail) {
		if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
			throw new ResourceNotFoundException("Authenticated student profile not found.");
		}
		return userRepository.findByEmailIgnoreCase(authenticatedEmail.trim())
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
	}

	private Difficulty parseOptionalDifficulty(String raw) {
		String trimmed = trimToNull(raw);
		if (trimmed == null) {
			return null;
		}
		try {
			return Difficulty.valueOf(trimmed.toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("Invalid difficulty '" + trimmed + "'. Supported: EASY, MEDIUM, HARD.");
		}
	}

	private String trimToNull(String value) {
		if (value == null) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private String snippet(String text, int maxLen) {
		if (text == null) return null;
		String clean = text.replaceAll("\\s+", " ").trim();
		return clean.length() <= maxLen ? clean : clean.substring(0, maxLen - 3) + "...";
	}
}
