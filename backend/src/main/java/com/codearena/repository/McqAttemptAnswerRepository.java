package com.codearena.repository;

import com.codearena.entity.McqAttemptAnswer;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link McqAttemptAnswer} records.
 */
public interface McqAttemptAnswerRepository extends JpaRepository<McqAttemptAnswer, Long> {

	@Query("""
			SELECT aa FROM McqAttemptAnswer aa
			JOIN FETCH aa.question q
			JOIN FETCH q.subject s
			LEFT JOIN FETCH q.topic t
			WHERE aa.attempt.id = :attemptId
			ORDER BY aa.id ASC
			""")
	List<McqAttemptAnswer> findByAttemptIdWithQuestions(@Param("attemptId") Long attemptId);

	@Query("""
			SELECT COUNT(aa) FROM McqAttemptAnswer aa
			WHERE aa.attempt.user.id = :userId
			  AND aa.attempt.submittedAt IS NOT NULL
			""")
	long countSubmittedAnswersByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT COUNT(aa) FROM McqAttemptAnswer aa
			WHERE aa.attempt.user.id = :userId
			  AND aa.attempt.submittedAt IS NOT NULL
			  AND aa.correct = true
			""")
	long countCorrectSubmittedAnswersByUserId(@Param("userId") Long userId);

	@Query("""
			SELECT aa.attempt.id, COUNT(aa)
			FROM McqAttemptAnswer aa
			WHERE aa.attempt.id IN :attemptIds AND aa.selectedOption IS NULL
			GROUP BY aa.attempt.id
			""")
	List<Object[]> countUnansweredByAttemptIds(@Param("attemptIds") java.util.Collection<Long> attemptIds);

	@Query("""
			SELECT s.id, COUNT(aa)
			FROM McqAttemptAnswer aa
			JOIN aa.attempt a
			JOIN a.subject s
			WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL
			GROUP BY s.id
			""")
	List<Object[]> countSubmittedAnswersBySubjectForUser(@Param("userId") Long userId);
}
