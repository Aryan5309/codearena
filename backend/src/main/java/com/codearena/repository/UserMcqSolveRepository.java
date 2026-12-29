package com.codearena.repository;

import com.codearena.entity.UserMcqSolve;
import java.util.Collection;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for first-correct-solve {@link UserMcqSolve} records.
 */
public interface UserMcqSolveRepository extends JpaRepository<UserMcqSolve, Long> {

	boolean existsByUserIdAndQuestionId(Long userId, Long questionId);

	@Query("""
			SELECT s.question.id FROM UserMcqSolve s
			WHERE s.user.id = :userId AND s.question.id IN :questionIds
			""")
	Set<Long> findSolvedQuestionIds(
			@Param("userId") Long userId,
			@Param("questionIds") Collection<Long> questionIds
	);

	long countByUserId(Long userId);

	@Query("SELECT COALESCE(SUM(s.xpAwarded), 0) FROM UserMcqSolve s WHERE s.user.id = :userId")
	int sumXpAwardedByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT q.subject.id, COUNT(s), COALESCE(SUM(s.xpAwarded), 0)
			FROM UserMcqSolve s
			JOIN s.question q
			WHERE s.user.id = :userId
			GROUP BY q.subject.id
			""")
	java.util.List<Object[]> countAndSumXpBySubjectForUser(@Param("userId") Long userId);

	@Query("""
			SELECT s FROM UserMcqSolve s
			JOIN FETCH s.question q
			JOIN FETCH q.subject sub
			WHERE s.user.id = :userId
			ORDER BY s.solvedAt DESC, s.id DESC
			""")
	java.util.List<UserMcqSolve> findAllWithDetailsForUser(@Param("userId") Long userId);
}
