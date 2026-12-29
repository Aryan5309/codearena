package com.codearena.repository;

import com.codearena.entity.SqlSubmission;
import com.codearena.entity.SqlSubmissionVerdict;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for {@link SqlSubmission} entities.
 */
public interface SqlSubmissionRepository extends JpaRepository<SqlSubmission, Long> {

	List<SqlSubmission> findByUserIdAndChallengeIdOrderByCreatedAtDescIdDesc(Long userId, Long challengeId);

	long countByUserId(Long userId);

	long countByUserIdAndVerdict(Long userId, SqlSubmissionVerdict verdict);

	@org.springframework.data.jpa.repository.Query("SELECT MAX(s.createdAt) FROM SqlSubmission s WHERE s.user.id = :userId")
	java.time.Instant findLatestCreatedAtByUserId(@org.springframework.data.repository.query.Param("userId") Long userId);

	@org.springframework.data.jpa.repository.Query("""
			SELECT sub.id,
			       COUNT(s),
			       SUM(CASE WHEN s.verdict = com.codearena.entity.SqlSubmissionVerdict.ACCEPTED THEN 1 ELSE 0 END),
			       MAX(s.createdAt)
			FROM SqlSubmission s
			JOIN s.challenge c
			JOIN c.subject sub
			WHERE s.user.id = :userId
			GROUP BY sub.id
			""")
	List<Object[]> countStatsBySubjectForUser(@org.springframework.data.repository.query.Param("userId") Long userId);

	@org.springframework.data.jpa.repository.Query("""
			SELECT s FROM SqlSubmission s
			JOIN FETCH s.challenge c
			JOIN FETCH c.subject sub
			WHERE s.user.id = :userId
			  AND (:fromTs IS NULL OR s.createdAt >= :fromTs)
			  AND (:toTs IS NULL OR s.createdAt <= :toTs)
			ORDER BY s.createdAt DESC, s.id DESC
			""")
	List<SqlSubmission> findRecentForTimeline(
			@org.springframework.data.repository.query.Param("userId") Long userId,
			@org.springframework.data.repository.query.Param("fromTs") java.time.Instant fromTs,
			@org.springframework.data.repository.query.Param("toTs") java.time.Instant toTs,
			org.springframework.data.domain.Pageable pageable
	);
}
