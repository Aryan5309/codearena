package com.codearena.repository;

import com.codearena.entity.ProblemHint;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for ordered progressive {@link ProblemHint} entries.
 */
public interface ProblemHintRepository extends JpaRepository<ProblemHint, Long> {

	List<ProblemHint> findByProblemIdOrderByHintOrderAsc(Long problemId);

	Optional<ProblemHint> findByProblemIdAndHintOrder(Long problemId, Integer hintOrder);

	long countByProblemId(Long problemId);

	@Query("SELECT h.problem.id, COUNT(h) FROM ProblemHint h WHERE h.problem.id IN :problemIds GROUP BY h.problem.id")
	List<Object[]> countByProblemIdsGrouped(@Param("problemIds") Collection<Long> problemIds);

	@Query("SELECT h.problem.id, COUNT(h) FROM ProblemHint h GROUP BY h.problem.id")
	List<Object[]> countAllByProblemGrouped();

	void deleteByProblemId(Long problemId);
}
