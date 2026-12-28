package com.codearena.repository;

import com.codearena.entity.TestCase;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/**
 * Spring Data JPA repository for {@link TestCase} records.
 */
public interface TestCaseRepository extends JpaRepository<TestCase, Long> {

	/**
	 * Student-safe query returning only visible sample test cases (is_sample = true).
	 */
	List<TestCase> findByProblemIdAndSampleTrueOrderByOrderIndexAsc(Long problemId);

	/**
	 * Internal evaluation query returning all test cases for a problem.
	 * Never expose hidden rows through student-facing endpoints.
	 */
	List<TestCase> findByProblemIdOrderByOrderIndexAsc(Long problemId);

	Optional<TestCase> findByIdAndProblemId(Long id, Long problemId);

	long countByProblemId(Long problemId);

	long countByProblemIdAndSampleTrue(Long problemId);

	@Query("SELECT tc.problem.id, COUNT(tc) FROM TestCase tc GROUP BY tc.problem.id")
	List<Object[]> countByProblemIdsGrouped();

	@Query("SELECT tc.problem.id, COUNT(tc) FROM TestCase tc WHERE tc.sample = true GROUP BY tc.problem.id")
	List<Object[]> countSampleByProblemIdsGrouped();
}
