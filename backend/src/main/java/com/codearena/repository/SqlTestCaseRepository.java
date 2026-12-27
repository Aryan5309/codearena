package com.codearena.repository;

import com.codearena.entity.SqlTestCase;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for {@link SqlTestCase} entities.
 */
public interface SqlTestCaseRepository extends JpaRepository<SqlTestCase, Long> {

	List<SqlTestCase> findByChallengeIdOrderByOrderIndexAscIdAsc(Long challengeId);

	List<SqlTestCase> findByChallengeIdAndSampleTrueOrderByOrderIndexAscIdAsc(Long challengeId);

	Optional<SqlTestCase> findByIdAndChallengeId(Long id, Long challengeId);

	long countByChallengeIdAndSampleTrue(Long challengeId);

	long countByChallengeId(Long challengeId);
}
