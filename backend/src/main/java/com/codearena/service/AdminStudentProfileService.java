package com.codearena.service;

import com.codearena.dto.AdminStudentProfileDtos.AdminActivityEventResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminActivityTimelineResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminCodingActivityItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptDetailResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptQuestionResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMockTestsResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminStudentProfileOverviewResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminSubjectProgressItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminXpHistoryResponse;
import com.codearena.dto.AdminStudentProfileDtos.XpTransactionItemResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.McqAttempt;
import com.codearena.entity.McqAttemptAnswer;
import com.codearena.entity.McqQuestion;
import com.codearena.entity.SqlSubmission;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserMcqSolve;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.entity.UserSqlSolve;
import com.codearena.entity.XpTransaction;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.McqAttemptAnswerRepository;
import com.codearena.repository.McqAttemptRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.SqlSubmissionRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserMcqSolveRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import com.codearena.repository.XpTransactionRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Read-only comprehensive student analytics service for Admin Panel → Users → Inspect.
 * Reuses {@link ProfileStatsService#computeStatsForUser} so student and admin views never diverge,
 * strictly redacts secrets and active quiz answer keys, and never fabricates historical records.
 */
@Service
public class AdminStudentProfileService {

	private static final int MAX_PAGE_SIZE = 50;
	private static final int TIMELINE_WINDOW_CAP = 500;
	private static final int XP_FULL_FETCH_CAP = 2000;

	private final UserRepository userRepository;
	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final SubmissionRepository submissionRepository;
	private final UserProblemSolveRepository userProblemSolveRepository;
	private final McqAttemptRepository mcqAttemptRepository;
	private final McqAttemptAnswerRepository mcqAttemptAnswerRepository;
	private final UserMcqSolveRepository userMcqSolveRepository;
	private final SqlSubmissionRepository sqlSubmissionRepository;
	private final UserSqlSolveRepository userSqlSolveRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final XpTransactionRepository xpTransactionRepository;
	private final ProfileStatsService profileStatsService;

	public AdminStudentProfileService(
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository userProblemSolveRepository,
			McqAttemptRepository mcqAttemptRepository,
			McqAttemptAnswerRepository mcqAttemptAnswerRepository,
			UserMcqSolveRepository userMcqSolveRepository,
			SqlSubmissionRepository sqlSubmissionRepository,
			UserSqlSolveRepository userSqlSolveRepository,
			RefreshTokenRepository refreshTokenRepository,
			XpTransactionRepository xpTransactionRepository,
			ProfileStatsService profileStatsService
	) {
		this.userRepository = userRepository;
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.submissionRepository = submissionRepository;
		this.userProblemSolveRepository = userProblemSolveRepository;
		this.mcqAttemptRepository = mcqAttemptRepository;
		this.mcqAttemptAnswerRepository = mcqAttemptAnswerRepository;
		this.userMcqSolveRepository = userMcqSolveRepository;
		this.sqlSubmissionRepository = sqlSubmissionRepository;
		this.userSqlSolveRepository = userSqlSolveRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.xpTransactionRepository = xpTransactionRepository;
		this.profileStatsService = profileStatsService;
	}

	@Transactional(readOnly = true)
	public AdminStudentProfileOverviewResponse getOverview(Long userId) {
		User user = requireUser(userId);
		ProfileStatsResponse shared = profileStatsService.computeStatsForUser(user);

		boolean isActive = Boolean.TRUE.equals(user.getActive());
		Long rank = (user.getRole() == UserRole.STUDENT && isActive) ? shared.rank() : null;

		long failedCoding = Math.max(0L, shared.totalSubmissions() - shared.acceptedSubmissions());
		long mcqPracticeCount = mcqAttemptRepository.countSinglePracticeByUserId(userId);
		long mcqQuizAttempts = mcqAttemptRepository.countQuizAttemptsByUserId(userId);
		long mcqCompletedQuizzes = mcqAttemptRepository.countCompletedQuizzesByUserId(userId);
		Double rawAvgQuiz = mcqAttemptRepository.avgCompletedQuizScoreByUserId(userId);
		double avgMcqQuizScore = rawAvgQuiz == null ? 0.0 : Math.round(rawAvgQuiz * 10.0) / 10.0;

		Instant lastSessionAt = refreshTokenRepository.findLatestSessionActivityByUserId(userId);
		Instant lastCoding = submissionRepository.findLatestCreatedAtByUserId(userId);
		Instant lastMcq = mcqAttemptRepository.findLatestActivityByUserId(userId);
		Instant lastSql = sqlSubmissionRepository.findLatestCreatedAtByUserId(userId);
		Instant lastXp = xpTransactionRepository.findLatestCreatedAtByUserId(userId);
		Instant lastActivityAt = maxInstant(lastCoding, lastMcq, lastSql, lastXp);

		// Compute honest XP reconciliation totals without reading unbounded rows into memory
		int liveLedgerXp = xpTransactionRepository.sumXpByUserId(userId);
		int accountedTotalXp = shared.codingXp() + shared.mcqXp() + shared.sqlXp();
		int verifiedHistoricalXp = Math.max(0, accountedTotalXp - liveLedgerXp);
		int unattributedDelta = shared.totalXp() - accountedTotalXp;

		List<AdminSubjectProgressItemResponse> subjects = getSubjectProgress(userId);
		int subjectsPracticed = (int) subjects.stream()
				.filter(s -> s.totalSubmissions() > 0 || s.mcqAttemptedAnswers() > 0 || s.sqlSubmissions() > 0)
				.count();

		long totalRecordedActivity = 1L // account registration
				+ shared.totalSubmissions()
				+ mcqPracticeCount
				+ mcqQuizAttempts
				+ shared.sqlSubmissionCount()
				+ xpTransactionRepository.countByUserId(userId);

		// Reuse bounded top-50 submissions for the 12-week heatmap (same window as student Profile page)
		List<UserSubmissionItemResponse> heatmapSubmissions = submissionRepository
				.findSubmissionHistoryByUserId(
						userId,
						PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")))
				)
				.getContent();

		return new AdminStudentProfileOverviewResponse(
				user.getId(),
				user.getFullName(),
				user.getUsername(),
				user.getEmail(),
				user.getRole(),
				isActive,
				isActive ? "ACTIVE" : "DEACTIVATED",
				user.getCreatedAt(),
				false,
				lastSessionAt,
				lastActivityAt,
				shared.totalXp(),
				rank,
				shared.solvedCount(),
				shared.totalSubmissions(),
				shared.acceptedSubmissions(),
				failedCoding,
				shared.accuracyPercent(),
				mcqPracticeCount,
				mcqQuizAttempts,
				mcqCompletedQuizzes,
				shared.mcqSolvedCount(),
				shared.mcqAttemptedCount(),
				avgMcqQuizScore,
				shared.mcqAccuracyPercent(),
				0L,
				false,
				shared.codingXp(),
				shared.mcqXp(),
				shared.sqlXp(),
				liveLedgerXp,
				verifiedHistoricalXp,
				accountedTotalXp,
				unattributedDelta,
				shared.sqlSolvedCount(),
				shared.sqlSubmissionCount(),
				shared.sqlAccuracyPercent(),
				subjectsPracticed,
				totalRecordedActivity,
				shared.difficultyBreakdown(),
				shared.subjectProgress(),
				heatmapSubmissions
		);
	}

	@Transactional(readOnly = true)
	public AdminXpHistoryResponse getXpHistory(
			Long userId,
			int page,
			int size,
			String activityTypeParam,
			String subjectSlugParam,
			String fromParam,
			String toParam
	) {
		User user = requireUser(userId);
		validatePagination(page, size);
		String activityTypeFilter = trimUpperOrNull(activityTypeParam);
		String subjectFilter = trimLowerOrNull(subjectSlugParam);
		Instant fromTs = parseInstantBoundary(fromParam, false);
		Instant toTs = parseInstantBoundary(toParam, true);

		List<XpTransaction> liveRows = xpTransactionRepository.findFilteredForUser(
				userId, null, null, null, null, PageRequest.of(0, XP_FULL_FETCH_CAP)
		);
		Set<Long> coveredProblemSolveIds = xpTransactionRepository.findSourceRefIdsByUserIdAndSourceType(
				userId, XpLedgerService.SOURCE_PROBLEM_SOLVE
		);
		Set<Long> coveredMcqSolveIds = xpTransactionRepository.findSourceRefIdsByUserIdAndSourceType(
				userId, XpLedgerService.SOURCE_MCQ_SOLVE
		);
		Set<Long> coveredSqlSolveIds = xpTransactionRepository.findSourceRefIdsByUserIdAndSourceType(
				userId, XpLedgerService.SOURCE_SQL_SOLVE
		);

		List<XpTransactionItemResponse> allItems = new ArrayList<>();
		int liveLedgerXp = 0;
		int verifiedHistoricalXp = 0;
		boolean hasDeductions = false;
		Map<String, Integer> xpByActivity = new TreeMap<>();
		Map<String, Integer> xpBySubject = new TreeMap<>();

		for (XpTransaction tx : liveRows) {
			Subject s = tx.getSubject();
			int amt = tx.getXpAmount() != null ? tx.getXpAmount() : 0;
			liveLedgerXp += amt;
			if (amt < 0 || "REVERSAL".equalsIgnoreCase(tx.getActivityType())) {
				hasDeductions = true;
			}
			xpByActivity.merge(tx.getActivityType(), amt, Integer::sum);
			xpBySubject.merge(s != null ? s.getName() : "Platform", amt, Integer::sum);

			XpTransactionItemResponse dto = new XpTransactionItemResponse(
					"LIVE-" + tx.getId(),
					tx.getId(),
					tx.getActivityType(),
					tx.getSourceType(),
					tx.getSourceRefId(),
					tx.getRelatedEntityType(),
					tx.getRelatedEntityId(),
					tx.getRelatedCode(),
					tx.getRelatedTitle(),
					s != null ? s.getSlug() : null,
					s != null ? s.getName() : null,
					amt,
					tx.getReason(),
					tx.getOrigin(),
					tx.getCreatedAt(),
					tx.getOriginalXp(),
					tx.getHintsUsed(),
					tx.getXpMultiplier(),
					tx.getRewardPolicyVersion()
			);
			if (matchesXpFilters(dto, activityTypeFilter, subjectFilter, fromTs, toTs)) {
				allItems.add(dto);
			}
		}

		// Surface pre-V17 solves transparently as VERIFIED_HISTORICAL_SOURCE (never fabricated!)
		for (UserProblemSolve ups : userProblemSolveRepository.findAllWithDetailsForUser(userId)) {
			if (coveredProblemSolveIds.contains(ups.getId())) continue;
			int amt = ups.getXpAwarded() != null ? ups.getXpAwarded() : 0;
			if (amt <= 0) continue;
			Subject s = ups.getProblem().getSubject();
			verifiedHistoricalXp += amt;
			xpByActivity.merge(XpLedgerService.ACTIVITY_CODING_SOLVE, amt, Integer::sum);
			xpBySubject.merge(s.getName(), amt, Integer::sum);
			XpTransactionItemResponse dto = new XpTransactionItemResponse(
					"HIST-PROB-" + ups.getId(),
					null,
					XpLedgerService.ACTIVITY_CODING_SOLVE,
					XpLedgerService.SOURCE_PROBLEM_SOLVE,
					ups.getId(),
					"PROBLEM",
					ups.getProblem().getId(),
					ups.getProblem().getSlug(),
					ups.getProblem().getTitle(),
					s.getSlug(),
					s.getName(),
					amt,
					"Verified historical first accepted solve: " + ups.getProblem().getTitle(),
					"VERIFIED_HISTORICAL_SOURCE",
					ups.getSolvedAt(),
					ups.getOriginalXp(),
					ups.getHintsUsed(),
					ups.getXpMultiplier(),
					ups.getRewardPolicyVersion()
			);
			if (matchesXpFilters(dto, activityTypeFilter, subjectFilter, fromTs, toTs)) {
				allItems.add(dto);
			}
		}

		for (UserMcqSolve ums : userMcqSolveRepository.findAllWithDetailsForUser(userId)) {
			if (coveredMcqSolveIds.contains(ums.getId())) continue;
			int amt = ums.getXpAwarded() != null ? ums.getXpAwarded() : 0;
			if (amt <= 0) continue;
			McqQuestion q = ums.getQuestion();
			Subject s = q.getSubject();
			verifiedHistoricalXp += amt;
			xpByActivity.merge("MCQ_SOLVE_HISTORICAL", amt, Integer::sum);
			xpBySubject.merge(s.getName(), amt, Integer::sum);
			XpTransactionItemResponse dto = new XpTransactionItemResponse(
					"HIST-MCQ-" + ums.getId(),
					null,
					"MCQ_SOLVE_HISTORICAL",
					XpLedgerService.SOURCE_MCQ_SOLVE,
					ums.getId(),
					"MCQ_QUESTION",
					q.getId(),
					"mcq-" + q.getId(),
					snippet(q.getQuestionText(), 100),
					s.getSlug(),
					s.getName(),
					amt,
					"Verified historical first correct MCQ solve",
					"VERIFIED_HISTORICAL_SOURCE",
					ums.getSolvedAt()
			);
			if (matchesXpFilters(dto, activityTypeFilter, subjectFilter, fromTs, toTs)) {
				allItems.add(dto);
			}
		}

		for (UserSqlSolve uss : userSqlSolveRepository.findAllWithDetailsForUser(userId)) {
			if (coveredSqlSolveIds.contains(uss.getId())) continue;
			int amt = uss.getXpAwarded() != null ? uss.getXpAwarded() : 0;
			if (amt <= 0) continue;
			Subject s = uss.getChallenge().getSubject();
			verifiedHistoricalXp += amt;
			xpByActivity.merge(XpLedgerService.ACTIVITY_SQL_SOLVE, amt, Integer::sum);
			xpBySubject.merge(s.getName(), amt, Integer::sum);
			XpTransactionItemResponse dto = new XpTransactionItemResponse(
					"HIST-SQL-" + uss.getId(),
					null,
					XpLedgerService.ACTIVITY_SQL_SOLVE,
					XpLedgerService.SOURCE_SQL_SOLVE,
					uss.getId(),
					"SQL_CHALLENGE",
					uss.getChallenge().getId(),
					uss.getChallenge().getSlug(),
					uss.getChallenge().getTitle(),
					s.getSlug(),
					s.getName(),
					amt,
					"Verified historical first accepted SQL solve: " + uss.getChallenge().getTitle(),
					"VERIFIED_HISTORICAL_SOURCE",
					uss.getSolvedAt()
			);
			if (matchesXpFilters(dto, activityTypeFilter, subjectFilter, fromTs, toTs)) {
				allItems.add(dto);
			}
		}

		allItems.sort(Comparator.comparing(XpTransactionItemResponse::createdAt,
				Comparator.nullsLast(Comparator.reverseOrder()))
				.thenComparing(XpTransactionItemResponse::entryKey, Comparator.reverseOrder()));

		int userBalanceXp = user.getTotalXp() != null ? user.getTotalXp() : 0;
		int accountedTotalXp = liveLedgerXp + verifiedHistoricalXp;
		int unattributedDelta = userBalanceXp - accountedTotalXp;

		int totalElements = allItems.size();
		int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / size);
		int fromIdx = Math.min(page * size, totalElements);
		int toIdx = Math.min(fromIdx + size, totalElements);

		return new AdminXpHistoryResponse(
				userBalanceXp,
				liveLedgerXp,
				verifiedHistoricalXp,
				accountedTotalXp,
				unattributedDelta,
				xpByActivity,
				xpBySubject,
				hasDeductions,
				List.copyOf(allItems.subList(fromIdx, toIdx)),
				page,
				size,
				totalElements,
				totalPages,
				page + 1 < totalPages,
				page > 0
		);
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminCodingActivityItemResponse> getCodingActivity(
			Long userId,
			int page,
			int size,
			String verdictParam,
			String subjectSlugParam,
			String languageParam,
			String searchParam,
			boolean firstSolveOnly
	) {
		requireUser(userId);
		validatePagination(page, size);
		SubmissionVerdict verdict = parseVerdict(verdictParam);
		String subjectFilter = trimLowerOrNull(subjectSlugParam);
		String languageFilter = trimLowerOrNull(languageParam);
		String searchFilter = trimToNull(searchParam);

		long total = submissionRepository.countFilteredAdminCodingActivity(
				userId, verdict, subjectFilter, languageFilter, searchFilter, firstSolveOnly
		);
		List<Submission> rows = submissionRepository.findFilteredAdminCodingActivity(
				userId, verdict, subjectFilter, languageFilter, searchFilter, firstSolveOnly,
				PageRequest.of(page, size)
		);

		List<Long> subIds = rows.stream().map(Submission::getId).toList();
		Set<Long> firstSolveIds = subIds.isEmpty()
				? Set.of()
				: userProblemSolveRepository.findFirstSolveSubmissionIds(userId, subIds);

		List<AdminCodingActivityItemResponse> items = rows.stream()
				.map(s -> new AdminCodingActivityItemResponse(
						s.getId(),
						s.getProblem().getId(),
						s.getProblem().getSlug(),
						s.getProblem().getTitle(),
						s.getProblem().getSubject().getSlug(),
						s.getProblem().getSubject().getName(),
						s.getProblem().getDifficulty(),
						s.getLanguage(),
						s.getVerdict(),
						s.getExecutionTimeMs(),
						s.getMemoryUsedKb(),
						null,
						null,
						false,
						s.getXpAwarded() != null ? s.getXpAwarded() : 0,
						firstSolveIds.contains(s.getId()),
						s.getCreatedAt()
				))
				.toList();

		int totalPages = total == 0 ? 0 : (int) Math.ceil((double) total / size);
		return new PagedResponse<>(items, page, size, total, totalPages, page + 1 < totalPages, page > 0);
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminMcqAttemptItemResponse> getMcqHistory(
			Long userId,
			int page,
			int size,
			String modeParam,
			String statusParam,
			String subjectSlugParam
	) {
		requireUser(userId);
		validatePagination(page, size);
		String modeFilter = normalizeMcqMode(modeParam);
		String statusFilter = normalizeMcqStatus(statusParam);
		String subjectFilter = trimLowerOrNull(subjectSlugParam);

		long total = mcqAttemptRepository.countFilteredForAdmin(userId, modeFilter, statusFilter, subjectFilter);
		List<McqAttempt> rows = mcqAttemptRepository.findFilteredForAdmin(
				userId, modeFilter, statusFilter, subjectFilter, PageRequest.of(page, size)
		);

		List<Long> attemptIds = rows.stream().map(McqAttempt::getId).toList();
		Map<Long, Long> unansweredMap = new HashMap<>();
		if (!attemptIds.isEmpty()) {
			for (Object[] r : mcqAttemptAnswerRepository.countUnansweredByAttemptIds(attemptIds)) {
				if (r != null && r.length >= 2 && r[0] instanceof Number id && r[1] instanceof Number cnt) {
					unansweredMap.put(id.longValue(), cnt.longValue());
				}
			}
		}

		List<AdminMcqAttemptItemResponse> items = rows.stream()
				.map(a -> toMcqAttemptItem(a, unansweredMap.getOrDefault(a.getId(), 0L).intValue()))
				.toList();

		int totalPages = total == 0 ? 0 : (int) Math.ceil((double) total / size);
		return new PagedResponse<>(items, page, size, total, totalPages, page + 1 < totalPages, page > 0);
	}

	@Transactional(readOnly = true)
	public AdminMcqAttemptDetailResponse getMcqAttemptDetail(Long userId, Long attemptId) {
		requireUser(userId);
		McqAttempt attempt = mcqAttemptRepository.findOwnedById(attemptId, userId)
				.orElseThrow(() -> new ResourceNotFoundException("MCQ attempt not found for this user."));
		List<McqAttemptAnswer> answers = mcqAttemptAnswerRepository.findByAttemptIdWithQuestions(attempt.getId());

		boolean completed = attempt.getSubmittedAt() != null;
		int unanswered = (int) answers.stream().filter(a -> a.getSelectedOption() == null).count();
		int totalQ = attempt.getTotalQuestions() != null ? attempt.getTotalQuestions() : answers.size();
		int correct = completed && attempt.getCorrectCount() != null ? attempt.getCorrectCount() : 0;
		int answeredIncorrect = completed ? Math.max(0, totalQ - correct - unanswered) : 0;

		// STRICT SECURITY: never expose answer keys or explanations for an active / in-progress attempt.
		List<AdminMcqAttemptQuestionResponse> questionResponses = answers.stream()
				.map(a -> {
					McqQuestion q = a.getQuestion();
					return new AdminMcqAttemptQuestionResponse(
							q.getId(),
							q.getQuestionText(),
							q.getOptionA(),
							q.getOptionB(),
							q.getOptionC(),
							q.getOptionD(),
							a.getSelectedOption(),
							completed ? Boolean.TRUE.equals(a.getCorrect()) : null,
							completed ? q.getCorrectOption() : null,
							completed ? q.getExplanation() : null
					);
				})
				.toList();

		String mode = isSinglePractice(attempt) ? "PRACTICE" : "QUIZ";
		Long durationSec = (completed && attempt.getStartedAt() != null)
				? Math.max(0L, Duration.between(attempt.getStartedAt(), attempt.getSubmittedAt()).getSeconds())
				: null;

		return new AdminMcqAttemptDetailResponse(
				attempt.getId(),
				mode,
				buildMcqTitle(attempt, mode),
				attempt.getSubject().getSlug(),
				attempt.getSubject().getName(),
				attempt.getTopic() != null ? attempt.getTopic().getSlug() : null,
				attempt.getTopic() != null ? attempt.getTopic().getName() : null,
				totalQ,
				correct,
				answeredIncorrect,
				unanswered,
				correct,
				totalQ,
				attempt.getScorePercent(),
				attempt.getXpAwarded() != null ? attempt.getXpAwarded() : 0,
				completed ? "COMPLETED" : "IN_PROGRESS",
				!completed,
				durationSec,
				attempt.getStartedAt(),
				attempt.getSubmittedAt(),
				questionResponses
		);
	}

	@Transactional(readOnly = true)
	public AdminMockTestsResponse getMockTests(Long userId, int page, int size) {
		requireUser(userId);
		validatePagination(page, size);
		return new AdminMockTestsResponse(
				false,
				"Dedicated mock test sessions are not yet implemented in CodeArena. View multi-question quiz attempts under MCQ & Quizzes.",
				List.of(),
				page,
				size,
				0L,
				0,
				false,
				false
		);
	}

	@Transactional(readOnly = true)
	public List<AdminSubjectProgressItemResponse> getSubjectProgress(Long userId) {
		requireUser(userId);

		List<Subject> subjects = subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc();
		Map<Long, Long> totalProblems = toLongMap(problemRepository.countPublishedByActiveSubject());
		Map<Long, Long> solvedCoding = toLongMap(userProblemSolveRepository.countSolvedBySubjectForUser(userId));
		Map<Long, Integer> codingXpMap = toIntMap(userProblemSolveRepository.sumXpBySubjectForUser(userId), 1);

		Map<Long, Long> totalSubs = new HashMap<>();
		Map<Long, Long> accSubs = new HashMap<>();
		Map<Long, Instant> lastAct = new HashMap<>();

		for (Object[] r : submissionRepository.countSubmissionStatsBySubjectForUser(userId)) {
			long sid = ((Number) r[0]).longValue();
			totalSubs.put(sid, ((Number) r[1]).longValue());
			accSubs.put(sid, r[2] == null ? 0L : ((Number) r[2]).longValue());
			updateMax(lastAct, sid, (Instant) r[3]);
		}

		Map<Long, Long> mcqCompletedQuizzes = new HashMap<>();
		for (Object[] r : mcqAttemptRepository.countAttemptStatsBySubjectForUser(userId)) {
			long sid = ((Number) r[0]).longValue();
			mcqCompletedQuizzes.put(sid, r[2] == null ? 0L : ((Number) r[2]).longValue());
			updateMax(lastAct, sid, (Instant) r[3]);
		}

		Map<Long, Long> mcqAnswers = toLongMap(mcqAttemptAnswerRepository.countSubmittedAnswersBySubjectForUser(userId));
		Map<Long, Long> mcqSolved = new HashMap<>();
		Map<Long, Integer> mcqXpMap = new HashMap<>();
		for (Object[] r : userMcqSolveRepository.countAndSumXpBySubjectForUser(userId)) {
			long sid = ((Number) r[0]).longValue();
			mcqSolved.put(sid, ((Number) r[1]).longValue());
			mcqXpMap.put(sid, ((Number) r[2]).intValue());
		}

		Map<Long, Long> sqlSubs = new HashMap<>();
		for (Object[] r : sqlSubmissionRepository.countStatsBySubjectForUser(userId)) {
			long sid = ((Number) r[0]).longValue();
			sqlSubs.put(sid, ((Number) r[1]).longValue());
			updateMax(lastAct, sid, (Instant) r[3]);
		}

		Map<Long, Long> sqlSolved = new HashMap<>();
		Map<Long, Integer> sqlXpMap = new HashMap<>();
		for (Object[] r : userSqlSolveRepository.countAndSumXpBySubjectForUser(userId)) {
			long sid = ((Number) r[0]).longValue();
			sqlSolved.put(sid, ((Number) r[1]).longValue());
			sqlXpMap.put(sid, ((Number) r[2]).intValue());
		}

		List<AdminSubjectProgressItemResponse> result = new ArrayList<>(subjects.size());
		for (Subject s : subjects) {
			long sid = s.getId();
			long totP = totalProblems.getOrDefault(sid, 0L);
			long solP = solvedCoding.getOrDefault(sid, 0L);
			int cXp = codingXpMap.getOrDefault(sid, 0);
			int mXp = mcqXpMap.getOrDefault(sid, 0);
			int sqXp = sqlXpMap.getOrDefault(sid, 0);
			Integer pct = totP > 0 ? Math.min(100, (int) Math.round((solP * 100.0) / totP)) : null;
			result.add(new AdminSubjectProgressItemResponse(
					s.getSlug(),
					s.getName(),
					totP,
					solP,
					totalSubs.getOrDefault(sid, 0L),
					accSubs.getOrDefault(sid, 0L),
					mcqAnswers.getOrDefault(sid, 0L),
					mcqSolved.getOrDefault(sid, 0L),
					mcqCompletedQuizzes.getOrDefault(sid, 0L),
					sqlSolved.getOrDefault(sid, 0L),
					sqlSubs.getOrDefault(sid, 0L),
					cXp,
					mXp,
					sqXp,
					cXp + mXp + sqXp,
					pct,
					lastAct.get(sid)
			));
		}
		return result;
	}

	@Transactional(readOnly = true)
	public AdminActivityTimelineResponse getActivityTimeline(
			Long userId,
			int page,
			int size,
			String categoryParam,
			String fromParam,
			String toParam
	) {
		User user = requireUser(userId);
		validatePagination(page, size);
		String cat = normalizeActivityCategory(categoryParam);
		Instant fromTs = parseInstantBoundary(fromParam, false);
		Instant toTs = parseInstantBoundary(toParam, true);

		if ("MOCK_TEST".equals(cat)) {
			return new AdminActivityTimelineResponse(List.of(), page, size, 0, 0, false, false, TIMELINE_WINDOW_CAP, false);
		}

		int fetchLimit = Math.min(TIMELINE_WINDOW_CAP, Math.max(size * (page + 1), size));
		List<AdminActivityEventResponse> events = new ArrayList<>();
		boolean truncated = false;

		if (cat == null || "ACCOUNT".equals(cat)) {
			Instant regAt = user.getCreatedAt();
			if (inRange(regAt, fromTs, toTs)) {
				events.add(new AdminActivityEventResponse(
						"REG-" + user.getId(), "ACCOUNT", "USER_REGISTERED",
						"Account registered (@" + user.getUsername() + ")",
						null, null, null, user.getFullName(), null, "ACTIVE", regAt
				));
			}
		}

		if (cat == null || "CODING".equals(cat)) {
			List<Submission> subs = submissionRepository.findRecentForTimeline(
					userId, fromTs, toTs, PageRequest.of(0, fetchLimit)
			);
			if (subs.size() >= fetchLimit) truncated = true;
			for (Submission s : subs) {
				boolean acc = s.getVerdict() == SubmissionVerdict.ACCEPTED;
				events.add(new AdminActivityEventResponse(
						"SUB-" + s.getId(),
						"CODING",
						acc ? "CODING_ACCEPTED" : "CODING_FAILED",
						(acc ? "Accepted " : "Attempted ") + s.getProblem().getTitle() + " (" + s.getLanguage() + ")",
						s.getProblem().getSubject().getSlug(),
						s.getProblem().getSubject().getName(),
						s.getProblem().getSlug(),
						s.getProblem().getTitle(),
						s.getXpAwarded() != null && s.getXpAwarded() > 0 ? s.getXpAwarded() : null,
						s.getVerdict().name(),
						s.getCreatedAt()
				));
			}
		}

		if (cat == null || "MCQ".equals(cat)) {
			List<McqAttempt> attempts = mcqAttemptRepository.findRecentForTimeline(
					userId, fromTs, toTs, PageRequest.of(0, fetchLimit)
			);
			if (attempts.size() >= fetchLimit) truncated = true;
			for (McqAttempt a : attempts) {
				String mode = isSinglePractice(a) ? "PRACTICE" : "QUIZ";
				boolean done = a.getSubmittedAt() != null;
				String evType = "PRACTICE".equals(mode)
						? "MCQ_PRACTICED"
						: (done ? "MCQ_QUIZ_COMPLETED" : "MCQ_QUIZ_STARTED");
				String desc = "PRACTICE".equals(mode)
						? "Practiced 1 MCQ (" + a.getCorrectCount() + "/1 correct)"
						: (done ? "Completed MCQ quiz (" + a.getCorrectCount() + "/" + a.getTotalQuestions() + ")"
								: "Started MCQ quiz (" + a.getTotalQuestions() + " questions)");
				events.add(new AdminActivityEventResponse(
						"MCQ-" + a.getId(),
						"MCQ",
						evType,
						desc,
						a.getSubject().getSlug(),
						a.getSubject().getName(),
						"attempt-" + a.getId(),
						buildMcqTitle(a, mode),
						a.getXpAwarded() != null && a.getXpAwarded() > 0 ? a.getXpAwarded() : null,
						done ? "COMPLETED" : "IN_PROGRESS",
						done ? a.getSubmittedAt() : a.getStartedAt()
				));
			}
		}

		if (cat == null || "SQL".equals(cat)) {
			List<SqlSubmission> sqls = sqlSubmissionRepository.findRecentForTimeline(
					userId, fromTs, toTs, PageRequest.of(0, fetchLimit)
			);
			if (sqls.size() >= fetchLimit) truncated = true;
			for (SqlSubmission s : sqls) {
				events.add(new AdminActivityEventResponse(
						"SQL-" + s.getId(),
						"SQL",
						s.getVerdict().name().equals("ACCEPTED") ? "SQL_ACCEPTED" : "SQL_FAILED",
						"SQL " + s.getVerdict().name().toLowerCase(Locale.ROOT).replace('_', ' ') + ": " + s.getChallenge().getTitle(),
						s.getChallenge().getSubject().getSlug(),
						s.getChallenge().getSubject().getName(),
						s.getChallenge().getSlug(),
						s.getChallenge().getTitle(),
						s.getXpAwarded() != null && s.getXpAwarded() > 0 ? s.getXpAwarded() : null,
						s.getVerdict().name(),
						s.getCreatedAt()
				));
			}
		}

		if (cat == null || "XP".equals(cat)) {
			List<XpTransaction> txs = xpTransactionRepository.findFilteredForUser(
					userId, null, null, fromTs, toTs, PageRequest.of(0, fetchLimit)
			);
			if (txs.size() >= fetchLimit) truncated = true;
			for (XpTransaction x : txs) {
				Subject s = x.getSubject();
				events.add(new AdminActivityEventResponse(
						"XP-" + x.getId(),
						"XP",
						"XP_AWARDED",
						x.getReason(),
						s != null ? s.getSlug() : null,
						s != null ? s.getName() : null,
						x.getRelatedCode(),
						x.getRelatedTitle(),
						x.getXpAmount(),
						x.getOrigin(),
						x.getCreatedAt()
				));
			}
		}

		events.sort(Comparator.comparing(AdminActivityEventResponse::occurredAt,
				Comparator.nullsLast(Comparator.reverseOrder()))
				.thenComparing(AdminActivityEventResponse::eventId, Comparator.reverseOrder()));

		int total = events.size();
		int totalPages = total == 0 ? 0 : (int) Math.ceil((double) total / size);
		int start = Math.min(page * size, total);
		int end = Math.min(start + size, total);

		return new AdminActivityTimelineResponse(
				List.copyOf(events.subList(start, end)),
				page,
				size,
				total,
				totalPages,
				page + 1 < totalPages,
				page > 0,
				TIMELINE_WINDOW_CAP,
				truncated
		);
	}

	private AdminMcqAttemptItemResponse toMcqAttemptItem(McqAttempt a, int unanswered) {
		boolean completed = a.getSubmittedAt() != null;
		String mode = isSinglePractice(a) ? "PRACTICE" : "QUIZ";
		int totalQ = a.getTotalQuestions() != null ? a.getTotalQuestions() : 0;
		int correct = completed && a.getCorrectCount() != null ? a.getCorrectCount() : 0;
		int answeredIncorrect = completed ? Math.max(0, totalQ - correct - unanswered) : 0;
		Long durationSec = (completed && a.getStartedAt() != null)
				? Math.max(0L, Duration.between(a.getStartedAt(), a.getSubmittedAt()).getSeconds())
				: null;

		return new AdminMcqAttemptItemResponse(
				a.getId(),
				mode,
				buildMcqTitle(a, mode),
				a.getSubject().getSlug(),
				a.getSubject().getName(),
				a.getTopic() != null ? a.getTopic().getSlug() : null,
				a.getTopic() != null ? a.getTopic().getName() : null,
				totalQ,
				correct,
				answeredIncorrect,
				unanswered,
				correct,
				totalQ,
				a.getScorePercent(),
				a.getXpAwarded() != null ? a.getXpAwarded() : 0,
				completed ? "COMPLETED" : "IN_PROGRESS",
				durationSec,
				a.getStartedAt(),
				a.getSubmittedAt()
		);
	}

	private boolean isSinglePractice(McqAttempt a) {
		return a.getTotalQuestions() != null
				&& a.getTotalQuestions() == 1
				&& a.getSubmittedAt() != null
				&& a.getStartedAt() != null
				&& a.getSubmittedAt().equals(a.getStartedAt());
	}

	private String buildMcqTitle(McqAttempt a, String mode) {
		String prefix = "PRACTICE".equals(mode) ? "MCQ Practice" : "MCQ Quiz #" + a.getId();
		String subj = a.getSubject().getName();
		if (a.getTopic() != null && a.getTopic().getName() != null) {
			return prefix + " — " + subj + " · " + a.getTopic().getName();
		}
		return prefix + " — " + subj;
	}

	private boolean matchesXpFilters(
			XpTransactionItemResponse dto,
			String activityType,
			String subjectSlug,
			Instant fromTs,
			Instant toTs
	) {
		if (activityType != null && !activityType.equalsIgnoreCase(dto.activityType())) return false;
		if (subjectSlug != null && (dto.subjectSlug() == null || !subjectSlug.equalsIgnoreCase(dto.subjectSlug()))) return false;
		return inRange(dto.createdAt(), fromTs, toTs);
	}

	private boolean inRange(Instant ts, Instant fromTs, Instant toTs) {
		if (fromTs == null && toTs == null) return true;
		if (ts == null) return false;
		if (fromTs != null && ts.isBefore(fromTs)) return false;
		if (toTs != null && ts.isAfter(toTs)) return false;
		return true;
	}

	private Instant parseInstantBoundary(String raw, boolean endOfDay) {
		String t = trimToNull(raw);
		if (t == null) return null;
		try {
			if (t.length() == 10) {
				LocalDate d = LocalDate.parse(t);
				return endOfDay ? d.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().minusNanos(1)
						: d.atStartOfDay(ZoneOffset.UTC).toInstant();
			}
			return Instant.parse(t);
		} catch (Exception ex) {
			throw new IllegalArgumentException("Invalid date filter '" + t + "'. Use ISO-8601 date (YYYY-MM-DD) or instant.");
		}
	}

	private User requireUser(Long userId) {
		if (userId == null || userId <= 0) {
			throw new IllegalArgumentException("User ID must be a positive integer.");
		}
		return userRepository.findById(userId)
				.orElseThrow(() -> new ResourceNotFoundException("User not found."));
	}

	private void validatePagination(int page, int size) {
		if (page < 0) throw new IllegalArgumentException("Page index must not be negative.");
		if (size < 1 || size > MAX_PAGE_SIZE) {
			throw new IllegalArgumentException("Page size must be between 1 and " + MAX_PAGE_SIZE + ".");
		}
	}

	private SubmissionVerdict parseVerdict(String raw) {
		String t = trimToNull(raw);
		if (t == null || t.equalsIgnoreCase("ALL")) return null;
		try {
			return SubmissionVerdict.valueOf(t.toUpperCase(Locale.ROOT).replace(' ', '_'));
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("Invalid verdict filter '" + t + "'.");
		}
	}

	private String normalizeMcqMode(String raw) {
		String t = trimUpperOrNull(raw);
		if (t == null || t.equals("ALL")) return null;
		if (t.equals("PRACTICE") || t.equals("QUIZ")) return t;
		throw new IllegalArgumentException("Invalid MCQ mode '" + raw + "'. Allowed: ALL, PRACTICE, QUIZ.");
	}

	private String normalizeMcqStatus(String raw) {
		String t = trimUpperOrNull(raw);
		if (t == null || t.equals("ALL")) return null;
		if (t.equals("COMPLETED") || t.equals("IN_PROGRESS")) return t;
		throw new IllegalArgumentException("Invalid MCQ status '" + raw + "'. Allowed: ALL, COMPLETED, IN_PROGRESS.");
	}

	private String normalizeActivityCategory(String raw) {
		String t = trimUpperOrNull(raw);
		if (t == null || t.equals("ALL")) return null;
		return switch (t) {
			case "CODING", "MCQ", "MOCK_TEST", "MOCK_TESTS", "SQL", "XP", "ACCOUNT" ->
					t.equals("MOCK_TESTS") ? "MOCK_TEST" : t;
			default -> throw new IllegalArgumentException("Invalid activity category '" + raw + "'.");
		};
	}

	private Instant maxInstant(Instant... vals) {
		Instant best = null;
		for (Instant v : vals) {
			if (v != null && (best == null || v.isAfter(best))) best = v;
		}
		return best;
	}

	private void updateMax(Map<Long, Instant> map, Long key, Instant candidate) {
		if (candidate == null) return;
		Instant prev = map.get(key);
		if (prev == null || candidate.isAfter(prev)) map.put(key, candidate);
	}

	private Map<Long, Long> toLongMap(List<Object[]> rows) {
		Map<Long, Long> m = new HashMap<>();
		for (Object[] r : rows) {
			if (r != null && r.length >= 2 && r[0] instanceof Number id && r[1] instanceof Number cnt) {
				m.put(id.longValue(), cnt.longValue());
			}
		}
		return m;
	}

	private Map<Long, Integer> toIntMap(List<Object[]> rows, int valIdx) {
		Map<Long, Integer> m = new HashMap<>();
		for (Object[] r : rows) {
			if (r != null && r.length > valIdx && r[0] instanceof Number id && r[valIdx] instanceof Number val) {
				m.put(id.longValue(), val.intValue());
			}
		}
		return m;
	}

	private String trimToNull(String s) {
		if (s == null) return null;
		String t = s.trim();
		return t.isEmpty() ? null : t;
	}

	private String trimUpperOrNull(String s) {
		String t = trimToNull(s);
		return t == null || t.equalsIgnoreCase("ALL") ? null : t.toUpperCase(Locale.ROOT);
	}

	private String trimLowerOrNull(String s) {
		String t = trimToNull(s);
		return t == null ? null : t.toLowerCase(Locale.ROOT);
	}

	private String snippet(String text, int maxLen) {
		if (text == null) return null;
		String clean = text.replaceAll("\\s+", " ").trim();
		return clean.length() <= maxLen ? clean : clean.substring(0, maxLen - 3) + "...";
	}
}
