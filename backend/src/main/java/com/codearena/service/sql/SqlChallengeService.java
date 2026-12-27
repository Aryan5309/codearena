package com.codearena.service.sql;

import com.codearena.dto.PagedResponse;
import com.codearena.dto.SqlChallengeDetailResponse;
import com.codearena.dto.SqlChallengeSummaryResponse;
import com.codearena.dto.SqlProgressResponse;
import com.codearena.dto.SqlSampleTestCaseResponse;
import com.codearena.dto.SqlSubmissionHistoryResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlSubmission;
import com.codearena.entity.SqlSubmissionVerdict;
import com.codearena.entity.SqlTestCase;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SqlSubmissionRepository;
import com.codearena.repository.SqlTestCaseRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Student-facing read-only SQL challenge catalog, sample metadata, personal history, and progress.
 * SQL execution remains strictly disabled in Stage 19.1 until the isolated sql-runner is deployed.
 */
@Service
public class SqlChallengeService {

	private static final int MAX_PAGE_SIZE = 50;

	private final SqlChallengeRepository challengeRepository;
	private final SqlTestCaseRepository testCaseRepository;
	private final SqlSubmissionRepository submissionRepository;
	private final UserSqlSolveRepository solveRepository;
	private final UserRepository userRepository;
	private final boolean sqlRunnerEnabled;

	public SqlChallengeService(
			SqlChallengeRepository challengeRepository,
			SqlTestCaseRepository testCaseRepository,
			SqlSubmissionRepository submissionRepository,
			UserSqlSolveRepository solveRepository,
			UserRepository userRepository,
			@Value("${app.sql-runner.enabled:false}") boolean sqlRunnerEnabled
	) {
		this.challengeRepository = challengeRepository;
		this.testCaseRepository = testCaseRepository;
		this.submissionRepository = submissionRepository;
		this.solveRepository = solveRepository;
		this.userRepository = userRepository;
		this.sqlRunnerEnabled = sqlRunnerEnabled;
	}

	@Transactional(readOnly = true)
	public PagedResponse<SqlChallengeSummaryResponse> listPublishedChallenges(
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

		Page<SqlChallenge> result = challengeRepository.searchPublished(
				normalizedSubject,
				normalizedTopic,
				difficulty,
				PageRequest.of(safePage, safeSize)
		);

		List<Long> ids = result.getContent().stream().map(SqlChallenge::getId).toList();
		Set<Long> solvedIds = ids.isEmpty() ? Set.of() : solveRepository.findSolvedChallengeIds(user.getId(), ids);

		List<SqlChallengeSummaryResponse> items = result.getContent().stream()
				.map(c -> toSummary(c, solvedIds.contains(c.getId())))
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
	public SqlChallengeDetailResponse getPublishedChallenge(String authenticatedEmail, String slug) {
		User user = requireActiveUser(authenticatedEmail);
		SqlChallenge challenge = requirePublishedChallenge(slug);
		boolean solved = solveRepository.existsByUserIdAndChallengeId(user.getId(), challenge.getId());

		// Strictly expose SAMPLE test cases only (never hidden rows, seedSql, or verificationQuery).
		List<SqlSampleTestCaseResponse> samples = testCaseRepository
				.findByChallengeIdAndSampleTrueOrderByOrderIndexAscIdAsc(challenge.getId())
				.stream()
				.map(this::toSampleResponse)
				.toList();

		Topic topic = challenge.getTopic();
		return new SqlChallengeDetailResponse(
				challenge.getId(),
				challenge.getSlug(),
				challenge.getTitle(),
				challenge.getSubject().getId(),
				challenge.getSubject().getSlug(),
				challenge.getSubject().getName(),
				topic != null ? topic.getId() : null,
				topic != null ? topic.getSlug() : null,
				topic != null ? topic.getName() : null,
				challenge.getDifficulty(),
				challenge.getChallengeMode(),
				challenge.getStatement(),
				challenge.getSchemaSummaryJson(),
				challenge.getStarterQuery(),
				Boolean.TRUE.equals(challenge.getOrderSensitive()),
				Boolean.TRUE.equals(challenge.getCaseSensitiveColumns()),
				challenge.getMaxExecutionMs(),
				challenge.getMaxRows(),
				challenge.getXpReward(),
				solved,
				samples
		);
	}

	@Transactional(readOnly = true)
	public List<SqlSubmissionHistoryResponse> getMySubmissions(String authenticatedEmail, String slug) {
		User user = requireActiveUser(authenticatedEmail);
		String normalized = trimToNull(slug);
		if (normalized == null) {
			throw new ResourceNotFoundException("SQL challenge not found.");
		}
		// Audit Gap G4: Allow the authenticated owner to inspect their own historical submissions
		// even if an admin later unpublishes the challenge. Discovery and new runs/submits remain
		// strictly restricted to published challenges.
		SqlChallenge challenge = challengeRepository.findBySlugIgnoreCase(normalized)
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found: " + slug));
		return submissionRepository
				.findByUserIdAndChallengeIdOrderByCreatedAtDescIdDesc(user.getId(), challenge.getId())
				.stream()
				.map(s -> toHistoryResponse(s, challenge.getSlug()))
				.toList();
	}

	@Transactional(readOnly = true)
	public SqlProgressResponse getMyProgress(String authenticatedEmail) {
		User user = requireActiveUser(authenticatedEmail);
		Long userId = user.getId();
		int sqlXp = solveRepository.sumXpAwardedByUserId(userId);
		long solvedCount = solveRepository.countByUserId(userId);
		long submissionCount = submissionRepository.countByUserId(userId);
		long acceptedCount = submissionRepository.countByUserIdAndVerdict(userId, SqlSubmissionVerdict.ACCEPTED);
		double accuracy = submissionCount == 0
				? 0.0
				: Math.round((acceptedCount * 1000.0) / submissionCount) / 10.0;
		return new SqlProgressResponse(sqlXp, solvedCount, submissionCount, acceptedCount, accuracy);
	}

	/**
	 * Deliberately refuses to execute student SQL in Stage 19.1.
	 */
	@Transactional(readOnly = true)
	public void ensureExecutionEnabled(String authenticatedEmail, String slug) {
		requireActiveUser(authenticatedEmail);
		requirePublishedChallenge(slug);
		if (!sqlRunnerEnabled) {
			throw new ExecutionUnavailableException(
					"SQL execution sandbox is currently disabled. Query execution will be available in a future stage."
			);
		}
		throw new ExecutionUnavailableException(
				"SQL execution sandbox microservice is not configured in this build."
		);
	}

	private SqlChallenge requirePublishedChallenge(String slug) {
		String normalized = trimToNull(slug);
		if (normalized == null) {
			throw new ResourceNotFoundException("SQL challenge not found.");
		}
		return challengeRepository.findPublishedBySlug(normalized.toLowerCase(Locale.ROOT))
				.orElseThrow(() -> new ResourceNotFoundException("SQL challenge not found: " + slug));
	}

	private User requireActiveUser(String email) {
		if (email == null || email.isBlank()) {
			throw new ResourceNotFoundException("Authenticated student profile not found.");
		}
		return userRepository.findByEmailIgnoreCase(email.trim())
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
	}

	private Difficulty parseOptionalDifficulty(String raw) {
		String cleaned = trimToNull(raw);
		if (cleaned == null || cleaned.equalsIgnoreCase("ALL")) {
			return null;
		}
		try {
			return Difficulty.valueOf(cleaned.toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("Invalid difficulty '" + cleaned + "'. Must be EASY, MEDIUM, or HARD.");
		}
	}

	private SqlChallengeSummaryResponse toSummary(SqlChallenge c, boolean solved) {
		Topic t = c.getTopic();
		return new SqlChallengeSummaryResponse(
				c.getId(),
				c.getSlug(),
				c.getTitle(),
				c.getSubject().getId(),
				c.getSubject().getSlug(),
				c.getSubject().getName(),
				t != null ? t.getId() : null,
				t != null ? t.getSlug() : null,
				t != null ? t.getName() : null,
				c.getDifficulty(),
				c.getChallengeMode(),
				c.getXpReward(),
				c.getDisplayOrder(),
				solved
		);
	}

	private SqlSampleTestCaseResponse toSampleResponse(SqlTestCase tc) {
		return new SqlSampleTestCaseResponse(
				tc.getId(),
				tc.getName(),
				tc.getOrderIndex(),
				tc.getExpectedResultJson()
		);
	}

	private SqlSubmissionHistoryResponse toHistoryResponse(SqlSubmission s, String slug) {
		return new SqlSubmissionHistoryResponse(
				s.getId(),
				slug,
				s.getQueryText(),
				s.getVerdict(),
				s.getPassedCount(),
				s.getTotalCount(),
				s.getFailedCaseOrder(),
				s.getExecutionTimeMs(),
				s.getErrorMessage(),
				s.getXpAwarded(),
				s.getCreatedAt()
		);
	}

	private String trimToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
