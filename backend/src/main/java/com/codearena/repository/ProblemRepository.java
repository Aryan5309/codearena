package com.codearena.repository;

import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

	Optional<Problem> findBySlugIgnoreCase(String slug);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT p FROM Problem p WHERE p.id = :id")
	Optional<Problem> findByIdForUpdate(@Param("id") Long id);

	long countByPublishedTrue();

	boolean existsBySlugIgnoreCase(String slug);

	boolean existsBySlugIgnoreCaseAndIdNot(String slug, Long id);

	@Query("""
			SELECT p.subject.id, COUNT(p)
			FROM Problem p
			WHERE p.published = true AND p.subject.active = true
			GROUP BY p.subject.id
			""")
	List<Object[]> countPublishedByActiveSubject();

	@Query("SELECT p.subject.id, COUNT(p) FROM Problem p GROUP BY p.subject.id")
	List<Object[]> countAllBySubject();

	@Query("SELECT p.subject.id, COUNT(p) FROM Problem p WHERE p.published = true GROUP BY p.subject.id")
	List<Object[]> countPublishedBySubject();

	@Query("""
			SELECT p.topic.id, COUNT(p) FROM Problem p
			WHERE p.topic IS NOT NULL AND p.published = true
			GROUP BY p.topic.id
			""")
	List<Object[]> countPublishedByTopic();

	@Query("""
			SELECT p.topic.id, COUNT(p) FROM Problem p
			WHERE p.topic IS NOT NULL
			GROUP BY p.topic.id
			""")
	List<Object[]> countAllByTopic();

	@Query(
			value = """
					SELECT p FROM Problem p
					JOIN FETCH p.subject s
					WHERE (:search IS NULL
						OR LOWER(p.title) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(p.slug) LIKE LOWER(CONCAT('%', :search, '%')))
					  AND (:subjectId IS NULL OR s.id = :subjectId)
					  AND (:difficulty IS NULL OR p.difficulty = :difficulty)
					  AND (:published IS NULL OR p.published = :published)
					ORDER BY p.displayOrder ASC, p.id ASC
					""",
			countQuery = """
					SELECT COUNT(p) FROM Problem p
					WHERE (:search IS NULL
						OR LOWER(p.title) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(p.slug) LIKE LOWER(CONCAT('%', :search, '%')))
					  AND (:subjectId IS NULL OR p.subject.id = :subjectId)
					  AND (:difficulty IS NULL OR p.difficulty = :difficulty)
					  AND (:published IS NULL OR p.published = :published)
					"""
	)
	Page<Problem> searchAdminProblems(
			@Param("search") String search,
			@Param("subjectId") Long subjectId,
			@Param("difficulty") Difficulty difficulty,
			@Param("published") Boolean published,
			Pageable pageable
	);
}
