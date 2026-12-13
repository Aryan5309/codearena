package com.codearena.repository;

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
