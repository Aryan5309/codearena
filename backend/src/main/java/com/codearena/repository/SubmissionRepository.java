package com.codearena.repository;

import com.codearena.dto.AdminSubmissionSummaryResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link Submission} records.
 */
public interface SubmissionRepository extends JpaRepository<Submission, Long> {

	List<Submission> findByUserIdOrderByCreatedAtDesc(Long userId);

	List<Submission> findByUserIdAndProblemIdOrderByCreatedAtDesc(Long userId, Long problemId);

	long countByUserId(Long userId);

	long countByUserIdAndVerdict(Long userId, SubmissionVerdict verdict);

	long countByVerdict(SubmissionVerdict verdict);

	@Query("""
			SELECT sub FROM Submission sub
			JOIN FETCH sub.user u
			JOIN FETCH sub.problem p
			JOIN FETCH p.subject s
			ORDER BY sub.createdAt DESC, sub.id DESC
			""")
	List<Submission> findRecentWithDetails(Pageable pageable);

	@Query("""
			SELECT sub.user.id, COUNT(sub)
			FROM Submission sub
			WHERE sub.user.id IN :userIds
			GROUP BY sub.user.id
			""")
	List<Object[]> countByUserIds(@Param("userIds") List<Long> userIds);

	@Query("""
			SELECT sub.user.id, COUNT(sub),
			       SUM(CASE WHEN sub.verdict = com.codearena.entity.SubmissionVerdict.ACCEPTED THEN 1 ELSE 0 END)
			FROM Submission sub
			WHERE sub.user.id IN :userIds
			GROUP BY sub.user.id
			""")
	List<Object[]> countSubmissionStatsByUserIds(@Param("userIds") List<Long> userIds);

	@Query("""
			SELECT p.id, p.title, p.slug, s.name, p.difficulty, COUNT(sub),
			       SUM(CASE WHEN sub.verdict = com.codearena.entity.SubmissionVerdict.ACCEPTED THEN 1 ELSE 0 END)
			FROM Submission sub
			JOIN sub.problem p
			JOIN p.subject s
			GROUP BY p.id, p.title, p.slug, s.name, p.difficulty
			ORDER BY COUNT(sub) DESC
			""")
	List<Object[]> findMostAttemptedProblems(Pageable pageable);

	@Query("""
			SELECT s.id, s.name, s.slug, COUNT(sub)
			FROM Submission sub
			JOIN sub.problem p
			JOIN p.subject s
			GROUP BY s.id, s.name, s.slug
			ORDER BY COUNT(sub) DESC
			""")
	List<Object[]> findMostPopularSubjects(Pageable pageable);

	@Query(
			value = """
					SELECT new com.codearena.dto.AdminSubmissionSummaryResponse(
						sub.id, u.id, u.username, u.fullName,
						p.id, p.slug, p.title,
						s.id, s.name,
						sub.language, sub.verdict, sub.executionTimeMs, sub.memoryUsedKb,
						sub.xpAwarded, sub.createdAt
					)
					FROM Submission sub
					JOIN sub.user u
					JOIN sub.problem p
					JOIN p.subject s
					WHERE (:username IS NULL OR LOWER(u.username) LIKE LOWER(CONCAT('%', :username, '%')))
					  AND (:subjectId IS NULL OR s.id = :subjectId)
					  AND (:problemId IS NULL OR p.id = :problemId)
					  AND (:language IS NULL OR LOWER(sub.language) = LOWER(:language))
					  AND (:verdict IS NULL OR sub.verdict = :verdict)
					ORDER BY sub.createdAt DESC, sub.id DESC
					""",
			countQuery = """
					SELECT COUNT(sub) FROM Submission sub
					WHERE (:username IS NULL OR LOWER(sub.user.username) LIKE LOWER(CONCAT('%', :username, '%')))
					  AND (:subjectId IS NULL OR sub.problem.subject.id = :subjectId)
					  AND (:problemId IS NULL OR sub.problem.id = :problemId)
					  AND (:language IS NULL OR LOWER(sub.language) = LOWER(:language))
					  AND (:verdict IS NULL OR sub.verdict = :verdict)
					"""
	)
	Page<AdminSubmissionSummaryResponse> searchAdminSubmissions(
			@Param("username") String username,
			@Param("subjectId") Long subjectId,
			@Param("problemId") Long problemId,
			@Param("language") String language,
			@Param("verdict") SubmissionVerdict verdict,
			Pageable pageable
	);

	@Query(
			value = """
					SELECT new com.codearena.dto.UserSubmissionItemResponse(
						s.id, p.slug, p.title, sub.slug, sub.name,
						s.language, s.verdict, s.executionTimeMs, s.memoryUsedKb, s.xpAwarded, s.createdAt
					)
					FROM Submission s
					JOIN s.problem p
					JOIN p.subject sub
					WHERE s.user.id = :userId
					""",
			countQuery = "SELECT COUNT(s) FROM Submission s WHERE s.user.id = :userId"
	)
	Page<UserSubmissionItemResponse> findSubmissionHistoryByUserId(
			@Param("userId") Long userId,
			Pageable pageable
	);

	@Query(
			value = """
					SELECT new com.codearena.dto.UserSubmissionItemResponse(
						s.id, p.slug, p.title, sub.slug, sub.name,
						s.language, s.verdict, s.executionTimeMs, s.memoryUsedKb, s.xpAwarded, s.createdAt
					)
					FROM Submission s
					JOIN s.problem p
					JOIN p.subject sub
					WHERE s.user.id = :userId AND s.verdict = :verdict
					""",
			countQuery = "SELECT COUNT(s) FROM Submission s WHERE s.user.id = :userId AND s.verdict = :verdict"
	)
	Page<UserSubmissionItemResponse> findSubmissionHistoryByUserIdAndVerdict(
			@Param("userId") Long userId,
			@Param("verdict") SubmissionVerdict verdict,
			Pageable pageable
	);
}
