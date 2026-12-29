package com.codearena.repository;

import com.codearena.entity.McqAttempt;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link McqAttempt} records.
 */
public interface McqAttemptRepository extends JpaRepository<McqAttempt, Long> {

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.user.id = :userId
			ORDER BY a.startedAt DESC, a.id DESC
			""")
	List<McqAttempt> findByUserIdOrderByStartedAtDesc(@Param("userId") Long userId);

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.id = :attemptId AND a.user.id = :userId
			""")
	Optional<McqAttempt> findOwnedById(
			@Param("attemptId") Long attemptId,
			@Param("userId") Long userId
	);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("""
			SELECT a FROM McqAttempt a
			WHERE a.id = :attemptId AND a.user.id = :userId
			""")
	Optional<McqAttempt> findOwnedByIdForUpdate(
			@Param("attemptId") Long attemptId,
			@Param("userId") Long userId
	);

	@Query("SELECT COUNT(a) FROM McqAttempt a WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL")
	long countSubmittedByUserId(@Param("userId") Long userId);

	@Query("SELECT COUNT(a) FROM McqAttempt a WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL AND a.totalQuestions = 1 AND a.submittedAt = a.startedAt")
	long countSinglePracticeByUserId(@Param("userId") Long userId);

	@Query("SELECT COUNT(a) FROM McqAttempt a WHERE a.user.id = :userId AND NOT (a.totalQuestions = 1 AND a.submittedAt IS NOT NULL AND a.submittedAt = a.startedAt)")
	long countQuizAttemptsByUserId(@Param("userId") Long userId);

	@Query("SELECT COUNT(a) FROM McqAttempt a WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL AND NOT (a.totalQuestions = 1 AND a.submittedAt = a.startedAt)")
	long countCompletedQuizzesByUserId(@Param("userId") Long userId);

	@Query("SELECT AVG(a.scorePercent) FROM McqAttempt a WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL AND NOT (a.totalQuestions = 1 AND a.submittedAt = a.startedAt)")
	Double avgCompletedQuizScoreByUserId(@Param("userId") Long userId);

	@Query("SELECT MAX(COALESCE(a.submittedAt, a.startedAt)) FROM McqAttempt a WHERE a.user.id = :userId")
	java.time.Instant findLatestActivityByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT s.id,
			       COUNT(a),
			       SUM(CASE WHEN a.submittedAt IS NOT NULL AND NOT (a.totalQuestions = 1 AND a.submittedAt = a.startedAt) THEN 1 ELSE 0 END),
			       MAX(COALESCE(a.submittedAt, a.startedAt))
			FROM McqAttempt a
			JOIN a.subject s
			WHERE a.user.id = :userId
			GROUP BY s.id
			""")
	List<Object[]> countAttemptStatsBySubjectForUser(@Param("userId") Long userId);

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.user.id = :userId
			  AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
			  AND (:status IS NULL
			       OR (:status = 'COMPLETED' AND a.submittedAt IS NOT NULL)
			       OR (:status = 'IN_PROGRESS' AND a.submittedAt IS NULL))
			  AND (:mode IS NULL
			       OR (:mode = 'PRACTICE' AND a.totalQuestions = 1 AND a.submittedAt IS NOT NULL AND a.submittedAt = a.startedAt)
			       OR (:mode = 'QUIZ' AND NOT (a.totalQuestions = 1 AND a.submittedAt IS NOT NULL AND a.submittedAt = a.startedAt)))
			ORDER BY COALESCE(a.submittedAt, a.startedAt) DESC, a.id DESC
			""")
	List<McqAttempt> findFilteredForAdmin(
			@Param("userId") Long userId,
			@Param("mode") String mode,
			@Param("status") String status,
			@Param("subjectSlug") String subjectSlug,
			org.springframework.data.domain.Pageable pageable
	);

	@Query("""
			SELECT COUNT(a) FROM McqAttempt a
			JOIN a.subject s
			WHERE a.user.id = :userId
			  AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
			  AND (:status IS NULL
			       OR (:status = 'COMPLETED' AND a.submittedAt IS NOT NULL)
			       OR (:status = 'IN_PROGRESS' AND a.submittedAt IS NULL))
			  AND (:mode IS NULL
			       OR (:mode = 'PRACTICE' AND a.totalQuestions = 1 AND a.submittedAt IS NOT NULL AND a.submittedAt = a.startedAt)
			       OR (:mode = 'QUIZ' AND NOT (a.totalQuestions = 1 AND a.submittedAt IS NOT NULL AND a.submittedAt = a.startedAt)))
			""")
	long countFilteredForAdmin(
			@Param("userId") Long userId,
			@Param("mode") String mode,
			@Param("status") String status,
			@Param("subjectSlug") String subjectSlug
	);

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.user.id = :userId
			  AND (:fromTs IS NULL OR COALESCE(a.submittedAt, a.startedAt) >= :fromTs)
			  AND (:toTs IS NULL OR COALESCE(a.submittedAt, a.startedAt) <= :toTs)
			ORDER BY COALESCE(a.submittedAt, a.startedAt) DESC, a.id DESC
			""")
	List<McqAttempt> findRecentForTimeline(
			@Param("userId") Long userId,
			@Param("fromTs") java.time.Instant fromTs,
			@Param("toTs") java.time.Instant toTs,
			org.springframework.data.domain.Pageable pageable
	);
}
