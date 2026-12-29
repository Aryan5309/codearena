package com.codearena.repository;

import com.codearena.entity.UserSqlSolve;
import java.util.Collection;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for first-correct-solve {@link UserSqlSolve} records.
 */
public interface UserSqlSolveRepository extends JpaRepository<UserSqlSolve, Long> {

	boolean existsByUserIdAndChallengeId(Long userId, Long challengeId);

	@Query("""
			SELECT s.challenge.id FROM UserSqlSolve s
			WHERE s.user.id = :userId AND s.challenge.id IN :challengeIds
			""")
	Set<Long> findSolvedChallengeIds(
			@Param("userId") Long userId,
			@Param("challengeIds") Collection<Long> challengeIds
	);

	long countByUserId(Long userId);

	@Query("SELECT COALESCE(SUM(s.xpAwarded), 0) FROM UserSqlSolve s WHERE s.user.id = :userId")
	int sumXpAwardedByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT c.subject.id, COUNT(s), COALESCE(SUM(s.xpAwarded), 0)
			FROM UserSqlSolve s
			JOIN s.challenge c
			WHERE s.user.id = :userId
			GROUP BY c.subject.id
			""")
	java.util.List<Object[]> countAndSumXpBySubjectForUser(@Param("userId") Long userId);

	@Query("""
			SELECT s FROM UserSqlSolve s
			JOIN FETCH s.challenge c
			JOIN FETCH c.subject sub
			WHERE s.user.id = :userId
			ORDER BY s.solvedAt DESC, s.id DESC
			""")
	java.util.List<UserSqlSolve> findAllWithDetailsForUser(@Param("userId") Long userId);
}
