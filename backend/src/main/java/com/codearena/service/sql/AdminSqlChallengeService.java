package com.codearena.service.sql;

import com.codearena.dto.AdminSqlChallengeDetailResponse;
import com.codearena.dto.AdminSqlChallengeRequest;
import com.codearena.dto.AdminSqlChallengeSummaryResponse;
import com.codearena.dto.AdminSqlTestCaseRequest;
import com.codearena.dto.AdminSqlTestCaseResponse;
import com.codearena.dto.AdminSqlValidateRequest;
import com.codearena.dto.AdminSqlValidationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.entity.SqlTestCase;
import com.codearena.entity.Subject;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SqlTestCaseRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.service.AdminAuditService;
import com.codearena.service.TopicService;
import com.codearena.service.sql.SqlResultComparator.SqlComparisonOptions;
import com.codearena.service.sql.SqlResultComparator.SqlComparisonResult;
import com.codearena.service.sql.SqlResultComparator.SqlResultSet;
import com.codearena.service.sql.runner.SqlRunnerClient;
import com.codearena.service.sql.runner.SqlRunnerExecuteResponse;
import com.codearena.service.sql.runner.SqlRunnerExecutionStatus;
import com.codearena.service.sql.runner.SqlRunnerTestCasePayload;
import com.codearena.service.sql.runner.SqlRunnerTestCaseResult;
import com.codearena.service.sql.runner.SqlRunnerValidateRequest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative management service for SQL challenges and trusted datasets.
 * Validates all inputs strictly and records every mutation via {@link AdminAuditService}.
 */
@Service
public class AdminSqlChallengeService {

	private static final int MAX_PAGE_SIZE = 50;

	private final SqlChallengeRepository challengeRepository;
	private final SqlTestCaseRepository testCaseRepository;
	private final SubjectRepository subjectRepository;
	private final TopicService topicService;
	private final AdminAuditService adminAuditService;
	private final ObjectMapper objectMapper;
	private final SqlExpectedResultParser expectedResultParser = new SqlExpectedResultParser();
	private final SqlResultComparator resultComparator = new SqlResultComparator();
	private final SqlRunnerClient sqlRunnerClient;
	private final boolean sqlRunnerEnabled;

	public AdminSqlChallengeService(
			SqlChallengeRepository challengeRepository,
			SqlTestCaseRepository testCaseRepository,
			SubjectRepository subjectRepository,
			TopicService topicService,
			AdminAuditService adminAuditService,
			ObjectMapper objectMapper
	) {
		this(challengeRepository, testCaseRepository, subjectRepository, topicService,
				adminAuditService, objectMapper, null, false);
	}

	@Autowired
	public AdminSqlChallengeService(
			SqlChallengeRepository challengeRepository,
			SqlTestCaseRepository testCaseRepository,
			SubjectRepository subjectRepository,
			TopicService topicService,
			AdminAuditService adminAuditService,
			ObjectMapper objectMapper,
			@Autowired(required = false) SqlRunnerClient sqlRunnerClient,
			@Value("${app.sql-runner.enabled:false}") boolean sqlRunnerEnabled
	) {
		this.challengeRepository = challengeRepository;
		this.testCaseRepository = testCaseRepository;
		this.subjectRepository = subjectRepository;
		this.topicService = topicService;
		this.adminAuditService = adminAuditService;
		this.objectMapper = objectMapper;
		this.sqlRunnerClient = sqlRunnerClient;
		this.sqlRunnerEnabled = sqlRunnerEnabled;
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminSqlChallengeSummaryResponse> searchChallenges(
			Long subjectId,
			Long topicId,
			Difficulty difficulty,
			SqlChallengeMode mode,
			Boolean published,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		Page<SqlChallenge> result = challengeRepository.searchAdmin(
				subjectId, topicId, difficulty, mode, published, PageRequest.of(safePage, safeSize)
		);

		List<AdminSqlChallengeSummaryResponse> items = result.getContent().stream()
				.map(c -> toSummary(
						c,
						testCaseRepository.countByChallengeId(c.getId()),
						testCaseRepository.countByChallengeIdAndSampleTrue(c.getId())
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
	public AdminSqlChallengeDetailResponse getChallengeDetail(Long id) {
		SqlChallenge challenge = challengeRepository.findByIdWithSubjectAndTopic(id)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));
		List<SqlTestCase> testCases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(id);
		return toDetail(challenge, testCases);
	}

	@Transactional
	public AdminSqlChallengeDetailResponse createChallenge(String adminEmail, AdminSqlChallengeRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (challengeRepository.existsBySlugIgnoreCase(normalizedSlug)) {
			throw new DuplicateResourceException("A SQL challenge with slug '" + normalizedSlug + "' already exists.");
		}

		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));
		Topic topic = topicService.resolveOptionalTopicForSubject(request.topicId(), subject.getId());
		validateOptionalJsonObject(request.schemaSummaryJson(), "schemaSummaryJson");

		SqlChallenge challenge = new SqlChallenge();
		applyRequest(challenge, subject, topic, normalizedSlug, request);
		challenge.setPublished(false);
		challenge.setUpdatedAt(Instant.now());

		SqlChallenge saved = challengeRepository.save(challenge);
		adminAuditService.recordAction(
				admin,
				"SQL_CHALLENGE_CREATED",
				"SQL_CHALLENGE",
				saved.getId(),
				toAuditJson(Map.of("slug", saved.getSlug(), "mode", saved.getChallengeMode().name()))
		);
		return toDetail(saved, List.of());
	}

	@Transactional
	public AdminSqlChallengeDetailResponse updateChallenge(
			String adminEmail,
			Long id,
			AdminSqlChallengeRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlChallenge challenge = challengeRepository.findByIdWithSubjectAndTopic(id)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));

		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (!challenge.getSlug().equalsIgnoreCase(normalizedSlug)
				&& challengeRepository.existsBySlugIgnoreCase(normalizedSlug)) {
			throw new DuplicateResourceException("A SQL challenge with slug '" + normalizedSlug + "' already exists.");
		}

		Subject subject = subjectRepository.findById(request.subjectId())
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));
		Topic topic = topicService.resolveOptionalTopicForSubject(request.topicId(), subject.getId());
		validateOptionalJsonObject(request.schemaSummaryJson(), "schemaSummaryJson");

		applyRequest(challenge, subject, topic, normalizedSlug, request);
		challenge.setUpdatedAt(Instant.now());

		SqlChallenge saved = challengeRepository.save(challenge);
		adminAuditService.recordAction(
				admin,
				"SQL_CHALLENGE_UPDATED",
				"SQL_CHALLENGE",
				saved.getId(),
				toAuditJson(Map.of("slug", saved.getSlug()))
		);
		List<SqlTestCase> testCases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(saved.getId());
		return toDetail(saved, testCases);
	}

	@Transactional
	public AdminSqlChallengeDetailResponse setPublished(String adminEmail, Long id, boolean published) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlChallenge challenge = challengeRepository.findByIdWithSubjectAndTopic(id)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));

		if (published) {
			List<SqlTestCase> cases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(id);
			long sampleCount = cases.stream().filter(tc -> Boolean.TRUE.equals(tc.getSample())).count();
			if (sampleCount == 0) {
				throw new IllegalArgumentException(
						"At least one sample test case is required before publishing a SQL challenge."
				);
			}
			for (SqlTestCase tc : cases) {
				// Audit Gap G2: Re-validate every test case expectedResultJson strictly before publishing.
				expectedResultParser.parse(tc.getExpectedResultJson());
				if (challenge.getChallengeMode() == SqlChallengeMode.DML
						&& (tc.getVerificationQuery() == null || tc.getVerificationQuery().isBlank())) {
					throw new IllegalArgumentException(
							"All test cases for a DML challenge must define a verificationQuery before publishing."
					);
				}
			}
		}

		challenge.setPublished(published);
		challenge.setUpdatedAt(Instant.now());
		SqlChallenge saved = challengeRepository.save(challenge);

		adminAuditService.recordAction(
				admin,
				published ? "SQL_CHALLENGE_PUBLISHED" : "SQL_CHALLENGE_UNPUBLISHED",
				"SQL_CHALLENGE",
				saved.getId(),
				toAuditJson(Map.of("slug", saved.getSlug(), "published", published))
		);
		List<SqlTestCase> testCases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(id);
		return toDetail(saved, testCases);
	}

	@Transactional
	public AdminSqlTestCaseResponse addTestCase(
			String adminEmail,
			Long challengeId,
			AdminSqlTestCaseRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlChallenge challenge = challengeRepository.findById(challengeId)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));
		validateTestCasePayload(challenge, request);

		SqlTestCase tc = new SqlTestCase();
		tc.setChallenge(challenge);
		tc.setName(trimToNull(request.name()));
		tc.setSeedSql(request.seedSql().trim());
		tc.setVerificationQuery(trimToNull(request.verificationQuery()));
		tc.setExpectedResultJson(request.expectedResultJson().trim());
		tc.setSample(Boolean.TRUE.equals(request.sample()));
		tc.setOrderIndex(request.orderIndex() != null ? request.orderIndex() : 0);

		SqlTestCase saved = testCaseRepository.save(tc);
		adminAuditService.recordAction(
				admin,
				"SQL_TEST_CASE_CREATED",
				"SQL_TEST_CASE",
				saved.getId(),
				toAuditJson(Map.of("challengeId", challengeId, "sample", Boolean.TRUE.equals(saved.getSample())))
		);
		return toTestCaseResponse(saved);
	}

	@Transactional
	public AdminSqlTestCaseResponse updateTestCase(
			String adminEmail,
			Long challengeId,
			Long testCaseId,
			AdminSqlTestCaseRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlChallenge challenge = challengeRepository.findById(challengeId)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));
		SqlTestCase tc = testCaseRepository.findByIdAndChallengeId(testCaseId, challengeId)
				.orElseThrow(() -> new ResourceNotFoundException("SQL test case not found."));
		validateTestCasePayload(challenge, request);

		tc.setName(trimToNull(request.name()));
		tc.setSeedSql(request.seedSql().trim());
		tc.setVerificationQuery(trimToNull(request.verificationQuery()));
		tc.setExpectedResultJson(request.expectedResultJson().trim());
		tc.setSample(Boolean.TRUE.equals(request.sample()));
		tc.setOrderIndex(request.orderIndex() != null ? request.orderIndex() : 0);

		SqlTestCase saved = testCaseRepository.save(tc);
		adminAuditService.recordAction(
				admin,
				"SQL_TEST_CASE_UPDATED",
				"SQL_TEST_CASE",
				saved.getId(),
				toAuditJson(Map.of("challengeId", challengeId, "sample", Boolean.TRUE.equals(saved.getSample())))
		);
		return toTestCaseResponse(saved);
	}

	@Transactional
	public void deleteTestCase(String adminEmail, Long challengeId, Long testCaseId) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlTestCase tc = testCaseRepository.findByIdAndChallengeId(testCaseId, challengeId)
				.orElseThrow(() -> new ResourceNotFoundException("SQL test case not found."));
		testCaseRepository.delete(tc);
		adminAuditService.recordAction(
				admin,
				"SQL_TEST_CASE_DELETED",
				"SQL_TEST_CASE",
				testCaseId,
				toAuditJson(Map.of("challengeId", challengeId))
		);
	}

	/**
	 * Audit Gap G5: Validates an admin's reference SQL solution strictly through the isolated
	 * {@link SqlRunnerClient}. Never executes against platform TiDB, never awards XP, and never
	 * creates student submissions or solve rows. Deliberately NOT annotated {@code @Transactional}
	 * so audit records persist even when the runner fails closed (HTTP 503) and no HikariCP
	 * connection is held open during the outbound HTTP call.
	 */
	public AdminSqlValidationResponse validateChallenge(
			String adminEmail,
			Long id,
			AdminSqlValidateRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		SqlChallenge challenge = challengeRepository.findByIdWithSubjectAndTopic(id)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found."));

		if (challenge.getChallengeMode() == SqlChallengeMode.DML) {
			throw new IllegalArgumentException("DML challenge validation is currently disabled. Only QUERY mode is permitted.");
		}

		List<SqlTestCase> cases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(id);
		if (cases.isEmpty()) {
			throw new IllegalArgumentException("At least one test case is required before validating a SQL challenge.");
		}
		for (SqlTestCase tc : cases) {
			expectedResultParser.parse(tc.getExpectedResultJson());
		}

		adminAuditService.recordAction(
				admin,
				"SQL_CHALLENGE_VALIDATION_ATTEMPTED",
				"SQL_CHALLENGE",
				id,
				toAuditJson(Map.of("slug", challenge.getSlug(), "testCases", cases.size()))
		);

		if (!sqlRunnerEnabled || sqlRunnerClient == null) {
			throw new ExecutionUnavailableException(
					"SQL execution sandbox is currently disabled. Reference solution validation is unavailable."
			);
		}

		List<SqlRunnerTestCasePayload> payloads = cases.stream()
				.map(tc -> new SqlRunnerTestCasePayload(
						tc.getId(), tc.getOrderIndex(), tc.getSeedSql(), tc.getVerificationQuery()
				))
				.toList();

		SqlRunnerValidateRequest runnerRequest = new SqlRunnerValidateRequest(
				"admin-val-" + UUID.randomUUID().toString().substring(0, 12),
				challenge.getSlug(),
				challenge.getChallengeMode(),
				challenge.getSchemaSql(),
				request.referenceQuery(),
				challenge.getMaxExecutionMs(),
				challenge.getMaxRows(),
				payloads
		);

		SqlRunnerExecuteResponse response = sqlRunnerClient.validateReferenceSolution(runnerRequest);
		if (response == null || response.status() == SqlRunnerExecutionStatus.UNAVAILABLE
				|| response.status() == SqlRunnerExecutionStatus.AUTH_FAILED) {
			throw new ExecutionUnavailableException("SQL execution sandbox is currently unavailable.");
		}

		if (response.status() != SqlRunnerExecutionStatus.SUCCEEDED) {
			int passedCount = (int) response.results().stream()
					.filter(r -> r.status() == SqlRunnerExecutionStatus.SUCCEEDED)
					.count();
			Integer failedCaseOrder = response.results().stream()
					.filter(r -> r.status() != SqlRunnerExecutionStatus.SUCCEEDED)
					.map(SqlRunnerTestCaseResult::orderIndex)
					.findFirst()
					.orElse(response.results().isEmpty()
							? null
							: response.results().get(response.results().size() - 1).orderIndex());
			return new AdminSqlValidationResponse(
					false,
					response.status().name(),
					passedCount,
					cases.size(),
					failedCaseOrder,
					response.totalExecutionTimeMs(),
					response.errorMessage() != null ? response.errorMessage() : "Reference solution failed execution."
			);
		}

		Map<Long, SqlRunnerTestCaseResult> resultsByCaseId = response.results().stream()
				.collect(Collectors.toMap(SqlRunnerTestCaseResult::testCaseId, r -> r, (a, b) -> a));

		SqlComparisonOptions options = new SqlComparisonOptions(
				Boolean.TRUE.equals(challenge.getOrderSensitive()),
				Boolean.TRUE.equals(challenge.getCaseSensitiveColumns()),
				SqlResultComparator.DEFAULT_NUMERIC_SCALE
		);

		int passed = 0;
		for (SqlTestCase tc : cases) {
			SqlRunnerTestCaseResult actual = resultsByCaseId.get(tc.getId());
			if (actual == null || actual.status() != SqlRunnerExecutionStatus.SUCCEEDED) {
				String msg = actual != null && actual.errorMessage() != null
						? actual.errorMessage()
						: "Test case did not produce a valid execution result.";
				return new AdminSqlValidationResponse(
						false,
						actual != null ? actual.status().name() : "INTERNAL_ERROR",
						passed,
						cases.size(),
						tc.getOrderIndex(),
						response.totalExecutionTimeMs(),
						msg
				);
			}

			SqlResultSet expected = expectedResultParser.parse(tc.getExpectedResultJson());
			SqlComparisonResult cmp = resultComparator.compare(expected, actual.toResultSet(), options);
			if (!cmp.matched()) {
				return new AdminSqlValidationResponse(
						false,
						"WRONG_ANSWER",
						passed,
						cases.size(),
						tc.getOrderIndex(),
						response.totalExecutionTimeMs(),
						cmp.reason()
				);
			}
			passed += 1;
		}

		return new AdminSqlValidationResponse(
				true,
				"ACCEPTED",
				passed,
				cases.size(),
				null,
				response.totalExecutionTimeMs(),
				"Reference solution passed all " + passed + " test case(s)."
		);
	}

	private void applyRequest(
			SqlChallenge challenge,
			Subject subject,
			Topic topic,
			String normalizedSlug,
			AdminSqlChallengeRequest request
	) {
		challenge.setSubject(subject);
		challenge.setTopic(topic);
		challenge.setSlug(normalizedSlug);
		challenge.setTitle(request.title().trim());
		challenge.setDifficulty(request.difficulty());
		challenge.setStatement(request.statement().trim());
		challenge.setChallengeMode(request.challengeMode());
		challenge.setSchemaSql(request.schemaSql().trim());
		challenge.setSchemaSummaryJson(trimToNull(request.schemaSummaryJson()));
		challenge.setStarterQuery(trimToNull(request.starterQuery()));
		challenge.setExplanation(trimToNull(request.explanation()));
		challenge.setOrderSensitive(Boolean.TRUE.equals(request.orderSensitive()));
		challenge.setCaseSensitiveColumns(Boolean.TRUE.equals(request.caseSensitiveColumns()));
		int maxExecMs = request.maxExecutionMs() != null ? request.maxExecutionMs() : 2000;
		if (maxExecMs < 100 || maxExecMs > 2000) {
			throw new IllegalArgumentException("maxExecutionMs must be between 100 and 2000.");
		}
		int maxRows = request.maxRows() != null ? request.maxRows() : 500;
		if (maxRows < 1 || maxRows > 500) {
			throw new IllegalArgumentException("maxRows must be between 1 and 500.");
		}
		challenge.setMaxExecutionMs(maxExecMs);
		challenge.setMaxRows(maxRows);
		challenge.setXpReward(request.xpReward());
		challenge.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : 0);
	}

	private void validateTestCasePayload(SqlChallenge challenge, AdminSqlTestCaseRequest request) {
		if (challenge.getChallengeMode() == SqlChallengeMode.DML
				&& (request.verificationQuery() == null || request.verificationQuery().isBlank())) {
			throw new IllegalArgumentException(
					"verificationQuery is required for DML challenge test cases."
			);
		}
		validateExpectedResultJson(request.expectedResultJson());
	}

	private void validateExpectedResultJson(String rawJson) {
		expectedResultParser.parse(rawJson);
	}

	private void validateOptionalJsonObject(String rawJson, String fieldName) {
		String trimmed = trimToNull(rawJson);
		if (trimmed == null) return;
		try {
			JsonNode node = objectMapper.readTree(trimmed);
			if (node == null || !node.isObject()) {
				throw new IllegalArgumentException(fieldName + " must be a JSON object.");
			}
		} catch (IllegalArgumentException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalArgumentException(fieldName + " must be valid JSON.");
		}
	}

	private AdminSqlChallengeSummaryResponse toSummary(SqlChallenge c, long totalCases, long sampleCases) {
		Topic t = c.getTopic();
		return new AdminSqlChallengeSummaryResponse(
				c.getId(),
				c.getSubject().getId(),
				c.getSubject().getSlug(),
				c.getSubject().getName(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				c.getSlug(),
				c.getTitle(),
				c.getDifficulty(),
				c.getChallengeMode(),
				c.getXpReward(),
				c.getDisplayOrder(),
				Boolean.TRUE.equals(c.getPublished()),
				totalCases,
				sampleCases,
				c.getCreatedAt(),
				c.getUpdatedAt()
		);
	}

	private AdminSqlChallengeDetailResponse toDetail(SqlChallenge c, List<SqlTestCase> testCases) {
		Topic t = c.getTopic();
		return new AdminSqlChallengeDetailResponse(
				c.getId(),
				c.getSubject().getId(),
				c.getSubject().getSlug(),
				c.getSubject().getName(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				c.getSlug(),
				c.getTitle(),
				c.getDifficulty(),
				c.getChallengeMode(),
				c.getStatement(),
				c.getSchemaSql(),
				c.getSchemaSummaryJson(),
				c.getStarterQuery(),
				c.getExplanation(),
				Boolean.TRUE.equals(c.getOrderSensitive()),
				Boolean.TRUE.equals(c.getCaseSensitiveColumns()),
				c.getMaxExecutionMs(),
				c.getMaxRows(),
				c.getXpReward(),
				c.getDisplayOrder(),
				Boolean.TRUE.equals(c.getPublished()),
				c.getCreatedAt(),
				c.getUpdatedAt(),
				testCases.stream().map(this::toTestCaseResponse).toList()
		);
	}

	private AdminSqlTestCaseResponse toTestCaseResponse(SqlTestCase tc) {
		return new AdminSqlTestCaseResponse(
				tc.getId(),
				tc.getChallenge().getId(),
				tc.getName(),
				tc.getSeedSql(),
				tc.getVerificationQuery(),
				tc.getExpectedResultJson(),
				Boolean.TRUE.equals(tc.getSample()),
				tc.getOrderIndex(),
				tc.getCreatedAt()
		);
	}

	private String trimToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private String toAuditJson(Map<String, Object> metadata) {
		try {
			return objectMapper.writeValueAsString(metadata);
		} catch (Exception ex) {
			return "{}";
		}
	}
}
