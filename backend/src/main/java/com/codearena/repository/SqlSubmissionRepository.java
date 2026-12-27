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
}
