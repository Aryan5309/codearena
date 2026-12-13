package com.codearena.repository;

import com.codearena.entity.TestCase;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
