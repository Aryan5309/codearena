package com.codearena.service;

import com.codearena.dto.DifficultyBreakdownResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.SolvedProblemResponse;
import com.codearena.dto.SubjectProgressResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlSubmissionVerdict;
import com.codearena.entity.Subject;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.McqAttemptAnswerRepository;
import com.codearena.repository.McqAttemptRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SqlSubmissionRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserMcqSolveRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes real student profile statistics, subject progress, and paginated submission/solve history
 * directly from persisted database records.
 */
@Service
public class ProfileStatsService {

	private static final int MAX_PAGE_SIZE = 50;

	private final UserRepository userRepository;
	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final SubmissionRepository submissionRepository;
	private final UserProblemSolveRepository userProblemSolveRepository;
	private final UserMcqSolveRepository userMcqSolveRepository;
	private final McqAttemptRepository mcqAttemptRepository;
	private final McqAttemptAnswerRepository mcqAttemptAnswerRepository;
	private final UserSqlSolveRepository userSqlSolveRepository;
	private final SqlSubmissionRepository sqlSubmissionRepository;

	public ProfileStatsService(
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository userProblemSolveRepository
	) {
		this(userRepository, subjectRepository, problemRepository, submissionRepository,
				userProblemSolveRepository, null, null, null, null, null);
	}

	public ProfileStatsService(
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository userProblemSolveRepository,
			UserMcqSolveRepository userMcqSolveRepository,
			McqAttemptRepository mcqAttemptRepository,
			McqAttemptAnswerRepository mcqAttemptAnswerRepository
	) {
		this(userRepository, subjectRepository, problemRepository, submissionRepository,
				userProblemSolveRepository, userMcqSolveRepository, mcqAttemptRepository,
				mcqAttemptAnswerRepository, null, null);
	}

	@Autowired
	public ProfileStatsService(
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository userProblemSolveRepository,
			UserMcqSolveRepository userMcqSolveRepository,
			McqAttemptRepository mcqAttemptRepository,
			McqAttemptAnswerRepository mcqAttemptAnswerRepository,
			UserSqlSolveRepository userSqlSolveRepository,
			SqlSubmissionRepository sqlSubmissionRepository
	) {
		this.userRepository = userRepository;
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.submissionRepository = submissionRepository;
		this.userProblemSolveRepository = userProblemSolveRepository;
		this.userMcqSolveRepository = userMcqSolveRepository;
		this.mcqAttemptRepository = mcqAttemptRepository;
		this.mcqAttemptAnswerRepository = mcqAttemptAnswerRepository;
		this.userSqlSolveRepository = userSqlSolveRepository;
		this.sqlSubmissionRepository = sqlSubmissionRepository;
	}

	@Transactional(readOnly = true)
	public ProfileStatsResponse getMyStats(String authenticatedEmail) {
		User user = requireActiveUser(authenticatedEmail);
		return computeStatsForUser(user);
	}

	/**
	 * Shared read-only profile statistics calculation reused by both the student Profile page
	 * and the Admin Student Profile Inspect API so metric definitions never diverge.
	 */
	@Transactional(readOnly = true)
	public ProfileStatsResponse computeStatsForUser(User user) {
		Long userId = user.getId();

		int totalXp = user.getTotalXp() != null ? user.getTotalXp() : 0;
		long solvedCount = userProblemSolveRepository.countByUserId(userId);
		long totalSubmissions = submissionRepository.countByUserId(userId);
		long acceptedSubmissions = submissionRepository.countByUserIdAndVerdict(userId, SubmissionVerdict.ACCEPTED);
		double accuracyPercent = totalSubmissions == 0
				? 0.0
				: Math.round((acceptedSubmissions * 1000.0) / totalSubmissions) / 10.0;

		Long rank = (user.getRole() == UserRole.STUDENT)
				? userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, totalXp) + 1
				: null;

		Map<Difficulty, Long> difficultyMap = new EnumMap<>(Difficulty.class);
		for (Object[] row : userProblemSolveRepository.countSolvedByDifficultyForUser(userId)) {
			if (row != null && row.length >= 2 && row[0] instanceof Difficulty diff && row[1] instanceof Number count) {
				difficultyMap.put(diff, count.longValue());
			}
		}

		DifficultyBreakdownResponse difficultyBreakdown = new DifficultyBreakdownResponse(
				difficultyMap.getOrDefault(Difficulty.EASY, 0L),
				difficultyMap.getOrDefault(Difficulty.MEDIUM, 0L),
				difficultyMap.getOrDefault(Difficulty.HARD, 0L)
		);

		Map<Long, Long> totalBySubjectId = toSubjectCountMap(problemRepository.countPublishedByActiveSubject());
		Map<Long, Long> solvedBySubjectId = toSubjectCountMap(userProblemSolveRepository.countSolvedBySubjectForUser(userId));

		List<Subject> activeSubjects = subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc();
		List<SubjectProgressResponse> subjectProgress = activeSubjects.stream()
				.map(subject -> new SubjectProgressResponse(
						subject.getSlug(),
						subject.getName(),
						solvedBySubjectId.getOrDefault(subject.getId(), 0L),
						totalBySubjectId.getOrDefault(subject.getId(), 0L)
				))
				.toList();

		int codingXp = userProblemSolveRepository.sumXpAwardedByUserId(userId);
		int mcqXp = userMcqSolveRepository != null ? userMcqSolveRepository.sumXpAwardedByUserId(userId) : 0;
		long mcqSolvedCount = userMcqSolveRepository != null ? userMcqSolveRepository.countByUserId(userId) : 0L;
		long mcqQuizAttemptCount = mcqAttemptRepository != null ? mcqAttemptRepository.countSubmittedByUserId(userId) : 0L;
		long mcqAttemptedCount = mcqAttemptAnswerRepository != null
				? mcqAttemptAnswerRepository.countSubmittedAnswersByUserId(userId)
				: 0L;
		long mcqCorrectCount = mcqAttemptAnswerRepository != null
				? mcqAttemptAnswerRepository.countCorrectSubmittedAnswersByUserId(userId)
				: 0L;
		double mcqAccuracyPercent = mcqAttemptedCount == 0
				? 0.0
				: Math.round((mcqCorrectCount * 1000.0) / mcqAttemptedCount) / 10.0;

		int sqlXp = userSqlSolveRepository != null ? userSqlSolveRepository.sumXpAwardedByUserId(userId) : 0;
		long sqlSolvedCount = userSqlSolveRepository != null ? userSqlSolveRepository.countByUserId(userId) : 0L;
		long sqlSubmissionCount = sqlSubmissionRepository != null ? sqlSubmissionRepository.countByUserId(userId) : 0L;
		long sqlAcceptedCount = sqlSubmissionRepository != null
				? sqlSubmissionRepository.countByUserIdAndVerdict(userId, SqlSubmissionVerdict.ACCEPTED)
				: 0L;
		double sqlAccuracyPercent = sqlSubmissionCount == 0
				? 0.0
				: Math.round((sqlAcceptedCount * 1000.0) / sqlSubmissionCount) / 10.0;

		return new ProfileStatsResponse(
				totalXp,
				solvedCount,
				totalSubmissions,
				acceptedSubmissions,
				accuracyPercent,
				rank,
				difficultyBreakdown,
				subjectProgress,
				codingXp,
				mcqXp,
				mcqAttemptedCount,
				mcqSolvedCount,
				mcqAccuracyPercent,
				mcqQuizAttemptCount,
				sqlXp,
				sqlSolvedCount,
				sqlSubmissionCount,
				sqlAccuracyPercent
		);
	}

	@Transactional(readOnly = true)
	public PagedResponse<UserSubmissionItemResponse> getMySubmissions(
			String authenticatedEmail,
			int page,
			int size,
			String verdictParam
	) {
		User user = requireActiveUser(authenticatedEmail);
		validatePagination(page, size);
		SubmissionVerdict verdict = parseVerdict(verdictParam);

		Pageable pageable = PageRequest.of(
				page,
				size,
				Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
		);

		Page<UserSubmissionItemResponse> resultPage = (verdict == null)
				? submissionRepository.findSubmissionHistoryByUserId(user.getId(), pageable)
				: submissionRepository.findSubmissionHistoryByUserIdAndVerdict(user.getId(), verdict, pageable);

		return toPagedResponse(resultPage);
	}

	@Transactional(readOnly = true)
	public PagedResponse<SolvedProblemResponse> getMySolvedProblems(
			String authenticatedEmail,
			int page,
			int size
	) {
		User user = requireActiveUser(authenticatedEmail);
		validatePagination(page, size);

		Pageable pageable = PageRequest.of(
				page,
				size,
				Sort.by(Sort.Direction.DESC, "solvedAt").and(Sort.by(Sort.Direction.DESC, "id"))
		);

		Page<SolvedProblemResponse> resultPage = userProblemSolveRepository
				.findSolvedProblemsByUserId(user.getId(), pageable);

		return toPagedResponse(resultPage);
	}

	private User requireActiveUser(String authenticatedEmail) {
		if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
			throw new ResourceNotFoundException("Authenticated student profile not found.");
		}
		return userRepository.findByEmailIgnoreCase(authenticatedEmail)
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
	}

	private void validatePagination(int page, int size) {
		if (page < 0) {
			throw new IllegalArgumentException("Page index must not be negative.");
		}
		if (size < 1 || size > MAX_PAGE_SIZE) {
			throw new IllegalArgumentException("Page size must be between 1 and " + MAX_PAGE_SIZE + ".");
		}
	}

	private SubmissionVerdict parseVerdict(String rawVerdict) {
		if (rawVerdict == null || rawVerdict.isBlank()) {
			return null;
		}
		String normalized = rawVerdict.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
		try {
			return SubmissionVerdict.valueOf(normalized);
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException(
					"Invalid verdict '" + rawVerdict.trim() + "'. Allowed values: ACCEPTED, WRONG_ANSWER, COMPILATION_ERROR, RUNTIME_ERROR, TIME_LIMIT_EXCEEDED."
			);
		}
	}

	private Map<Long, Long> toSubjectCountMap(List<Object[]> rows) {
		Map<Long, Long> map = new HashMap<>();
		for (Object[] row : rows) {
			if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number count) {
				map.put(id.longValue(), count.longValue());
			}
		}
		return map;
	}

	private <T> PagedResponse<T> toPagedResponse(Page<T> pageData) {
		return new PagedResponse<>(
				pageData.getContent(),
				pageData.getNumber(),
				pageData.getSize(),
				pageData.getTotalElements(),
				pageData.getTotalPages(),
				pageData.hasNext(),
				pageData.hasPrevious()
		);
	}
}
