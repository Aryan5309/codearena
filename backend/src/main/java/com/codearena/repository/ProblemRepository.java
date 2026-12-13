package com.codearena.repository;

import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/**
 * Spring Data JPA repository for {@link Problem} records.
 */
public interface ProblemRepository extends JpaRepository<Problem, Long> {

	List<Problem> findBySubjectSlugAndPublishedTrueOrderByIdAsc(String subjectSlug);

	List<Problem> findBySubjectSlugAndDifficultyAndPublishedTrueOrderByIdAsc(
			String subjectSlug,
			Difficulty difficulty
	);

	Optional<Problem> findBySlugAndPublishedTrue(String slug);

	@Query("""
			SELECT p.subject.id, COUNT(p)
			FROM Problem p
			WHERE p.published = true AND p.subject.active = true
			GROUP BY p.subject.id
			""")
	List<Object[]> countPublishedByActiveSubject();
}
