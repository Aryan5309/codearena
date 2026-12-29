package com.codearena.repository;

import com.codearena.dto.SolvedProblemResponse;
import com.codearena.entity.UserProblemSolve;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link UserProblemSolve} first-solve records.
 */
public interface UserProblemSolveRepository extends JpaRepository<UserProblemSolve, Long> {

	boolean existsByUserIdAndProblemId(Long userId, Long problemId);

	Optional<UserProblemSolve> findByUserIdAndProblemId(Long userId, Long problemId);

	long countByUserId(Long userId);

	@Query("SELECT COALESCE(SUM(s.xpAwarded), 0) FROM UserProblemSolve s WHERE s.user.id = :userId")
	int sumXpAwardedByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT p.difficulty, COUNT(s)
			FROM UserProblemSolve s
			JOIN s.problem p
			WHERE s.user.id = :userId
			GROUP BY p.difficulty
			""")
	List<Object[]> countSolvedByDifficultyForUser(@Param("userId") Long userId);

	@Query("""
			SELECT sub.id, COUNT(s)
			FROM UserProblemSolve s
			JOIN s.problem p
			JOIN p.subject sub
			WHERE s.user.id = :userId AND sub.active = true
			GROUP BY sub.id
			""")
	List<Object[]> countSolvedBySubjectForUser(@Param("userId") Long userId);

	@Query("""
			SELECT s.user.id, COUNT(s)
			FROM UserProblemSolve s
			WHERE s.user.id IN :userIds
			GROUP BY s.user.id
			""")
	List<Object[]> countSolvedByUserIds(@Param("userIds") List<Long> userIds);

	@Query(
			value = """
					SELECT new com.codearena.dto.SolvedProblemResponse(
						p.slug, p.title, sub.slug, sub.name,
						p.difficulty, acc.language, s.xpAwarded, s.solvedAt
					)
					FROM UserProblemSolve s
					JOIN s.problem p
					JOIN p.subject sub
					JOIN s.acceptedSubmission acc
					WHERE s.user.id = :userId
					""",
			countQuery = "SELECT COUNT(s) FROM UserProblemSolve s WHERE s.user.id = :userId"
	)
	Page<SolvedProblemResponse> findSolvedProblemsByUserId(
			@Param("userId") Long userId,
			Pageable pageable
	);

	@Query("""
			SELECT sub.id, COALESCE(SUM(s.xpAwarded), 0)
			FROM UserProblemSolve s
			JOIN s.problem p
			JOIN p.subject sub
			WHERE s.user.id = :userId
			GROUP BY sub.id
			""")
	List<Object[]> sumXpBySubjectForUser(@Param("userId") Long userId);

	@Query("SELECT s.acceptedSubmission.id FROM UserProblemSolve s WHERE s.user.id = :userId AND s.acceptedSubmission.id IN :submissionIds")
	java.util.Set<Long> findFirstSolveSubmissionIds(
			@Param("userId") Long userId,
			@Param("submissionIds") java.util.Collection<Long> submissionIds
	);

	@Query("""
			SELECT s FROM UserProblemSolve s
			JOIN FETCH s.problem p
			JOIN FETCH p.subject sub
			WHERE s.user.id = :userId
			ORDER BY s.solvedAt DESC, s.id DESC
			""")
	List<UserProblemSolve> findAllWithDetailsForUser(@Param("userId") Long userId);
}
