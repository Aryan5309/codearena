package com.codearena.repository;

import com.codearena.entity.ProblemMetadata;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link ProblemMetadata} records.
 */
public interface ProblemMetadataRepository extends JpaRepository<ProblemMetadata, Long> {

	Optional<ProblemMetadata> findByProblemId(Long problemId);

	Optional<ProblemMetadata> findByStableKey(String stableKey);

	@Query("SELECT pm FROM ProblemMetadata pm WHERE pm.problem.id IN :problemIds")
	List<ProblemMetadata> findByProblemIdIn(@Param("problemIds") Collection<Long> problemIds);

	long countByPackId(String packId);
}
