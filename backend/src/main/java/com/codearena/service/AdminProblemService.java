package com.codearena.service;

import com.codearena.dto.AdminProblemDetailResponse;
import com.codearena.dto.AdminProblemHintDto;
import com.codearena.dto.AdminProblemRequest;
import com.codearena.dto.AdminProblemSummaryResponse;
import com.codearena.dto.AdminTestCaseDto;
import com.codearena.dto.AdminTestCaseRequest;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.ProblemHint;
import com.codearena.entity.ProblemMetadata;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemHintRepository;
import com.codearena.repository.ProblemMetadataRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.TopicRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative CRUD, test-case management, and publication workflow for coding problems.
 */
@Service
public class AdminProblemService {

	private static final int MAX_PAGE_SIZE = 50;

	private final ProblemRepository problemRepository;
	private final SubjectRepository subjectRepository;
	private final TopicRepository topicRepository;
	private final TestCaseRepository testCaseRepository;
	private final NotificationService notificationService;
	private final AdminAuditService adminAuditService;
	private ProblemHintRepository problemHintRepository;
	private ProblemMetadataRepository problemMetadataRepository;
	private ObjectMapper objectMapper = new ObjectMapper();

	public AdminProblemService(
			ProblemRepository problemRepository,
			SubjectRepository subjectRepository,
			TopicRepository topicRepository,
			TestCaseRepository testCaseRepository,
			NotificationService notificationService,
			AdminAuditService adminAuditService
	) {
		this.problemRepository = problemRepository;
		this.subjectRepository = subjectRepository;
		this.topicRepository = topicRepository;
		this.testCaseRepository = testCaseRepository;
		this.notificationService = notificationService;
		this.adminAuditService = adminAuditService;
	}

	@Autowired(required = false)
	public void setProblemHintRepository(ProblemHintRepository problemHintRepository) {
		this.problemHintRepository = problemHintRepository;
	}

	@Autowired(required = false)
	public void setProblemMetadataRepository(ProblemMetadataRepository problemMetadataRepository) {
		this.problemMetadataRepository = problemMetadataRepository;
	}

	@Autowired(required = false)
	public void setObjectMapper(ObjectMapper objectMapper) {
		if (objectMapper != null) {
			this.objectMapper = objectMapper;
		}
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminProblemSummaryResponse> searchProblems(
			String search,
			Long subjectId,
			Difficulty difficulty,
			Boolean published,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		String normalizedSearch = (search != null && !search.isBlank()) ? search.trim() : null;

		Page<Problem> result = problemRepository.searchAdminProblems(
				normalizedSearch,
				subjectId,
				difficulty,
				published,
				PageRequest.of(safePage, safeSize)
		);

		Map<Long, Long> totalTcCounts = toCountMap(testCaseRepository.countByProblemIdsGrouped());
		Map<Long, Long> sampleTcCounts = toCountMap(testCaseRepository.countSampleByProblemIdsGrouped());

		List<AdminProblemSummaryResponse> items = result.getContent()
				.stream()
				.map(p -> toSummaryResponse(
						p,
						totalTcCounts.getOrDefault(p.getId(), 0L),
						sampleTcCounts.getOrDefault(p.getId(), 0L)
				))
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
	public AdminProblemDetailResponse getProblemDetail(Long id) {
		Problem problem = problemRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found."));
		List<TestCase> testCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(problem.getId());
		return toDetailResponse(problem, testCases);
	}

	@Transactional
	public AdminProblemDetailResponse createProblem(String adminEmail, AdminProblemRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Selected subject does not exist."));

		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (problemRepository.existsBySlugIgnoreCase(normalizedSlug)) {
			throw new DuplicateResourceException("A problem with slug '" + normalizedSlug + "' already exists.");
		}

		boolean wantsPublished = Boolean.TRUE.equals(request.published());
		List<AdminTestCaseRequest> incomingCases = request.testCases() != null ? request.testCases() : List.of();
		if (wantsPublished) {
			validateProblemReadyForPublish(request.title(), request.statement(), subject, incomingCases.size());
			validateHintsForPublish(request.hints());
		} else {
			validateHintsShape(request.hints());
		}

		Problem problem = new Problem();
		applyProblemFields(problem, subject, normalizedSlug, request);
		problem.setPublished(wantsPublished);
		problem.setUpdatedAt(Instant.now());

		Problem saved = problemRepository.save(problem);
		saveHintsIfProvided(saved, request.hints());
		saveStructuredMetadataIfProvided(saved, request);
		List<TestCase> savedCases = new ArrayList<>();
		int idx = 1;
		for (AdminTestCaseRequest tcReq : incomingCases) {
			TestCase tc = new TestCase();
			tc.setProblem(saved);
			tc.setInputData(tcReq.inputData());
			tc.setExpectedOutput(tcReq.expectedOutput());
			tc.setSample(Boolean.TRUE.equals(tcReq.sample()));
			tc.setOrderIndex(tcReq.orderIndex() != null ? tcReq.orderIndex() : idx);
			savedCases.add(testCaseRepository.save(tc));
			idx++;
		}

		adminAuditService.recordAction(
				admin,
				"PROBLEM_CREATED",
				"PROBLEM",
				saved.getId(),
				"slug=" + saved.getSlug() + ",subject=" + subject.getSlug() + ",published=" + saved.getPublished()
		);

		if (wantsPublished) {
			notificationService.notifyProblemPublished(saved, subject);
			adminAuditService.recordAction(
					admin,
					"PROBLEM_PUBLISHED",
					"PROBLEM",
					saved.getId(),
					"slug=" + saved.getSlug()
			);
		}

		return toDetailResponse(saved, savedCases);
	}

	@Transactional
	public AdminProblemDetailResponse updateProblem(String adminEmail, Long id, AdminProblemRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Problem problem = problemRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found."));

		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Selected subject does not exist."));

		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (problemRepository.existsBySlugIgnoreCaseAndIdNot(normalizedSlug, id)) {
			throw new DuplicateResourceException("Another problem already uses slug '" + normalizedSlug + "'.");
		}

		boolean wasPublished = Boolean.TRUE.equals(problem.getPublished());
		boolean wantsPublished = request.published() != null ? request.published() : wasPublished;

		List<TestCase> existingCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(problem.getId());
		if (wantsPublished) {
			validateProblemReadyForPublish(request.title(), request.statement(), subject, existingCases.size());
			validateHintsForPublish(request.hints());
		} else {
			validateHintsShape(request.hints());
		}

		applyProblemFields(problem, subject, normalizedSlug, request);
		problem.setPublished(wantsPublished);
		problem.setUpdatedAt(Instant.now());

		Problem saved = problemRepository.save(problem);
		saveHintsIfProvided(saved, request.hints());
		saveStructuredMetadataIfProvided(saved, request);
		adminAuditService.recordAction(
				admin,
				"PROBLEM_EDITED",
				"PROBLEM",
				saved.getId(),
				"slug=" + saved.getSlug() + ",published=" + saved.getPublished()
		);

		if (!wasPublished && wantsPublished) {
			notificationService.notifyProblemPublished(saved, subject);
			adminAuditService.recordAction(
					admin,
					"PROBLEM_PUBLISHED",
					"PROBLEM",
					saved.getId(),
					"slug=" + saved.getSlug()
			);
		} else if (wasPublished && !wantsPublished) {
			adminAuditService.recordAction(
					admin,
					"PROBLEM_UNPUBLISHED",
					"PROBLEM",
					saved.getId(),
					"slug=" + saved.getSlug()
			);
		}

		return toDetailResponse(saved, existingCases);
	}

	@Transactional
	public AdminProblemDetailResponse setProblemPublished(String adminEmail, Long id, boolean published) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Problem problem = problemRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found."));

		boolean wasPublished = Boolean.TRUE.equals(problem.getPublished());
		List<TestCase> testCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(problem.getId());

		if (published) {
			validateProblemReadyForPublish(problem.getTitle(), problem.getStatement(), problem.getSubject(), testCases.size());
		}

		problem.setPublished(published);
		problem.setUpdatedAt(Instant.now());
		Problem saved = problemRepository.save(problem);

		adminAuditService.recordAction(
				admin,
				published ? "PROBLEM_PUBLISHED" : "PROBLEM_UNPUBLISHED",
				"PROBLEM",
				saved.getId(),
				"slug=" + saved.getSlug()
		);

		if (!wasPublished && published) {
			notificationService.notifyProblemPublished(saved, saved.getSubject());
		}

		return toDetailResponse(saved, testCases);
	}

	@Transactional
	public AdminTestCaseDto addTestCase(String adminEmail, Long problemId, AdminTestCaseRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Problem problem = problemRepository.findById(problemId)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found."));

		int nextOrder = request.orderIndex() != null
				? request.orderIndex()
				: (int) testCaseRepository.countByProblemId(problemId) + 1;

		TestCase tc = new TestCase();
		tc.setProblem(problem);
		tc.setInputData(request.inputData());
		tc.setExpectedOutput(request.expectedOutput());
		tc.setSample(Boolean.TRUE.equals(request.sample()));
		tc.setOrderIndex(nextOrder);

		TestCase saved = testCaseRepository.save(tc);
		adminAuditService.recordAction(
				admin,
				"TEST_CASE_ADDED",
				"TEST_CASE",
				saved.getId(),
				"problemId=" + problemId + ",sample=" + saved.getSample()
		);
		return toTestCaseDto(saved);
	}

	@Transactional
	public AdminTestCaseDto updateTestCase(
			String adminEmail,
			Long problemId,
			Long testCaseId,
			AdminTestCaseRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		TestCase tc = testCaseRepository.findByIdAndProblemId(testCaseId, problemId)
				.orElseThrow(() -> new ResourceNotFoundException("Test case not found for this problem."));

		tc.setInputData(request.inputData());
		tc.setExpectedOutput(request.expectedOutput());
		if (request.sample() != null) {
			tc.setSample(request.sample());
		}
		if (request.orderIndex() != null) {
			tc.setOrderIndex(request.orderIndex());
		}

		TestCase saved = testCaseRepository.save(tc);
		adminAuditService.recordAction(
				admin,
				"TEST_CASE_EDITED",
				"TEST_CASE",
				saved.getId(),
				"problemId=" + problemId + ",sample=" + saved.getSample()
		);
		return toTestCaseDto(saved);
	}

	@Transactional
	public void deleteTestCase(String adminEmail, Long problemId, Long testCaseId) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Problem problem = problemRepository.findByIdForUpdate(problemId)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found."));
		TestCase tc = testCaseRepository.findByIdAndProblemId(testCaseId, problemId)
				.orElseThrow(() -> new ResourceNotFoundException("Test case not found for this problem."));

		long totalForProblem = testCaseRepository.countByProblemId(problemId);
		if (Boolean.TRUE.equals(problem.getPublished()) && totalForProblem <= 1) {
			throw new IllegalArgumentException(
					"A published problem must retain at least one test case. Unpublish the problem before deleting its final test case.");
		}
		if (Boolean.TRUE.equals(problem.getPublished()) && Boolean.TRUE.equals(tc.getSample())
				&& testCaseRepository.countByProblemIdAndSampleTrue(problemId) <= 1) {
			throw new IllegalArgumentException(
					"A published problem must retain at least one sample test case. Unpublish the problem before deleting its final sample test case.");
		}

		testCaseRepository.delete(tc);
		adminAuditService.recordAction(
				admin,
				"TEST_CASE_DELETED",
				"TEST_CASE",
				testCaseId,
				"problemId=" + problemId
		);
	}

	private void applyProblemFields(
			Problem problem,
			Subject subject,
			String normalizedSlug,
			AdminProblemRequest request
	) {
		problem.setSubject(subject);
		if (request.topicId() != null) {
			Topic topic = topicRepository.findByIdWithSubject(request.topicId())
					.orElseThrow(() -> new ResourceNotFoundException("Selected topic does not exist."));
			if (!topic.getSubject().getId().equals(subject.getId())) {
				throw new IllegalArgumentException("Topic does not belong to the selected subject.");
			}
			problem.setTopic(topic);
		} else {
			problem.setTopic(null);
		}
		problem.setSlug(normalizedSlug);
		problem.setTitle(request.title().trim());
		problem.setDifficulty(request.difficulty());
		problem.setStatement(request.statement().trim());
		problem.setConstraintsText(trimOrNull(request.constraints()));
		problem.setInputFormat(trimOrNull(request.inputFormat()));
		problem.setOutputFormat(trimOrNull(request.outputFormat()));
		problem.setSampleInput(request.sampleInput());
		problem.setSampleOutput(request.sampleOutput());
		problem.setExplanation(trimOrNull(request.explanation()));
		problem.setXpReward(request.xpReward());
		problem.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : 0);
	}

	private void validateProblemReadyForPublish(
			String title,
			String statement,
			Subject subject,
			int testCaseCount
	) {
		if (title == null || title.isBlank() || statement == null || statement.isBlank()) {
			throw new IllegalArgumentException("Problem title and statement are required before publishing.");
		}
		if (subject == null || !Boolean.TRUE.equals(subject.getActive())) {
			throw new IllegalArgumentException("Problems can only be published under an active subject.");
		}
		if (testCaseCount < 1) {
			throw new IllegalArgumentException(
					"Add at least one test case (sample or hidden) before publishing this problem.");
		}
	}

	private String trimOrNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private Map<Long, Long> toCountMap(List<Object[]> rows) {
		Map<Long, Long> map = new HashMap<>();
		if (rows == null) return map;
		for (Object[] row : rows) {
			if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
				map.put(id.longValue(), cnt.longValue());
			}
		}
		return map;
	}

	private AdminProblemSummaryResponse toSummaryResponse(
			Problem p,
			long testCaseCount,
			long sampleTestCaseCount
	) {
		Subject s = p.getSubject();
		Topic t = p.getTopic();
		return new AdminProblemSummaryResponse(
				p.getId(),
				s != null ? s.getId() : null,
				s != null ? s.getSlug() : null,
				s != null ? s.getName() : null,
				p.getSlug(),
				p.getTitle(),
				p.getDifficulty(),
				p.getXpReward(),
				p.getDisplayOrder() != null ? p.getDisplayOrder() : 0,
				Boolean.TRUE.equals(p.getPublished()),
				testCaseCount,
				sampleTestCaseCount,
				p.getCreatedAt(),
				p.getUpdatedAt(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null
		);
	}

	private AdminProblemDetailResponse toDetailResponse(Problem p, List<TestCase> testCases) {
		Subject s = p.getSubject();
		Topic t = p.getTopic();
		List<AdminProblemHintDto> hints = (problemHintRepository != null && p.getId() != null)
				? problemHintRepository.findByProblemIdOrderByHintOrderAsc(p.getId()).stream()
						.map(h -> new AdminProblemHintDto(
								h.getId(),
								h.getHintOrder(),
								h.getHintType(),
								h.getTitle(),
								h.getContent()
						))
						.toList()
				: List.of();
		ProblemMetadata meta = (problemMetadataRepository != null && p.getId() != null)
				? problemMetadataRepository.findByProblemId(p.getId()).orElse(null)
				: null;
		return new AdminProblemDetailResponse(
				p.getId(),
				s != null ? s.getId() : null,
				s != null ? s.getSlug() : null,
				s != null ? s.getName() : null,
				p.getSlug(),
				p.getTitle(),
				p.getDifficulty(),
				p.getStatement(),
				p.getConstraintsText(),
				p.getInputFormat(),
				p.getOutputFormat(),
				p.getSampleInput(),
				p.getSampleOutput(),
				p.getExplanation(),
				p.getXpReward(),
				p.getDisplayOrder() != null ? p.getDisplayOrder() : 0,
				Boolean.TRUE.equals(p.getPublished()),
				testCases.stream().map(this::toTestCaseDto).toList(),
				p.getCreatedAt(),
				p.getUpdatedAt(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				hints,
				meta != null ? parseJsonStringList(meta.getSampleExplanationsJson()) : List.of(),
				meta != null ? parseJsonStringList(meta.getTaskStepsJson()) : List.of(),
				meta != null ? parseJsonStringList(meta.getEdgeCasesJson()) : List.of(),
				meta != null ? parseJsonStringList(meta.getLearningObjectivesJson()) : List.of()
		);
	}

	private void validateHintsShape(List<AdminProblemHintDto> hints) {
		if (hints == null || hints.isEmpty()) {
			return;
		}
		Set<Integer> seenOrders = new HashSet<>();
		for (AdminProblemHintDto h : hints) {
			if (h == null || h.hintOrder() == null || h.hintOrder() < 1 || h.hintOrder() > 3) {
				throw new IllegalArgumentException("Hint order must be 1, 2, or 3.");
			}
			if (!seenOrders.add(h.hintOrder())) {
				throw new IllegalArgumentException("Duplicate hint order: " + h.hintOrder());
			}
			if (h.title() == null || h.title().isBlank() || h.content() == null || h.content().isBlank()) {
				throw new IllegalArgumentException("Hint " + h.hintOrder() + " must include both title and content.");
			}
		}
	}

	private void validateHintsForPublish(List<AdminProblemHintDto> hints) {
		validateHintsShape(hints);
		if (hints != null && !hints.isEmpty() && hints.size() != 3) {
			throw new IllegalArgumentException(
					"Provide all 3 progressive hints (Conceptual, Approach, Implementation) or leave all hints empty before publishing."
			);
		}
	}

	private void saveHintsIfProvided(Problem problem, List<AdminProblemHintDto> hints) {
		if (problemHintRepository == null || hints == null) {
			return;
		}
		Map<Integer, ProblemHint> existingByOrder = new HashMap<>();
		for (ProblemHint existing : problemHintRepository.findByProblemIdOrderByHintOrderAsc(problem.getId())) {
			existingByOrder.put(existing.getHintOrder(), existing);
		}
		Set<Integer> incomingOrders = new HashSet<>();
		Instant now = Instant.now();
		List<AdminProblemHintDto> sorted = hints.stream()
				.sorted(Comparator.comparingInt(AdminProblemHintDto::hintOrder))
				.toList();
		for (AdminProblemHintDto dto : sorted) {
			incomingOrders.add(dto.hintOrder());
			ProblemHint entity = existingByOrder.getOrDefault(dto.hintOrder(), new ProblemHint());
			entity.setProblem(problem);
			entity.setHintOrder(dto.hintOrder());
			entity.setHintType(ProblemHint.defaultTypeForOrder(dto.hintOrder()));
			entity.setTitle(dto.title().trim());
			entity.setContent(dto.content().trim());
			entity.setUpdatedAt(now);
			problemHintRepository.save(entity);
		}
		for (Map.Entry<Integer, ProblemHint> entry : existingByOrder.entrySet()) {
			if (!incomingOrders.contains(entry.getKey())) {
				problemHintRepository.delete(entry.getValue());
			}
		}
	}

	private void saveStructuredMetadataIfProvided(Problem problem, AdminProblemRequest request) {
		if (problemMetadataRepository == null) {
			return;
		}
		boolean hasAny = request.sampleExplanations() != null
				|| request.taskSteps() != null
				|| request.edgeCases() != null
				|| request.learningObjectives() != null;
		if (!hasAny) {
			return;
		}
		ProblemMetadata meta = problemMetadataRepository.findByProblemId(problem.getId())
				.orElseGet(() -> {
					ProblemMetadata created = new ProblemMetadata();
					created.setProblem(problem);
					created.setStableKey("admin-" + problem.getSlug());
					created.setPackId("admin");
					created.setChallengeType("CODING");
					created.setPrepTags("FUNDAMENTALS");
					created.setProvenanceType("CURATED");
					created.setProvenanceLabel("CodeArena Curated Problem");
					return created;
				});
		if (request.sampleExplanations() != null) {
			meta.setSampleExplanationsJson(toJsonArrayOrNull(request.sampleExplanations()));
		}
		if (request.taskSteps() != null) {
			meta.setTaskStepsJson(toJsonArrayOrNull(request.taskSteps()));
		}
		if (request.edgeCases() != null) {
			meta.setEdgeCasesJson(toJsonArrayOrNull(request.edgeCases()));
		}
		if (request.learningObjectives() != null) {
			meta.setLearningObjectivesJson(toJsonArrayOrNull(request.learningObjectives()));
		}
		meta.setUpdatedAt(Instant.now());
		problemMetadataRepository.save(meta);
	}

	private List<String> parseJsonStringList(String json) {
		if (json == null || json.isBlank()) {
			return List.of();
		}
		try {
			return objectMapper.readValue(json, new TypeReference<List<String>>() {});
		} catch (Exception ex) {
			return List.of();
		}
	}

	private String toJsonArrayOrNull(List<String> values) {
		if (values == null) {
			return null;
		}
		List<String> cleaned = values.stream()
				.filter(v -> v != null && !v.isBlank())
				.map(String::trim)
				.toList();
		if (cleaned.isEmpty()) {
			return null;
		}
		try {
			return objectMapper.writeValueAsString(cleaned);
		} catch (Exception ex) {
			return null;
		}
	}

	private AdminTestCaseDto toTestCaseDto(TestCase tc) {
		return new AdminTestCaseDto(
				tc.getId(),
				tc.getInputData(),
				tc.getExpectedOutput(),
				Boolean.TRUE.equals(tc.getSample()),
				tc.getOrderIndex(),
				tc.getCreatedAt()
		);
	}
}
