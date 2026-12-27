package com.codearena.repository;

import com.codearena.entity.Difficulty;
import com.codearena.entity.McqQuestion;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link McqQuestion} records.
 */
public interface McqQuestionRepository extends JpaRepository<McqQuestion, Long> {

	@Query("""
			SELECT q FROM McqQuestion q
			JOIN FETCH q.subject s
			LEFT JOIN FETCH q.topic t
			WHERE q.id = :id
			""")
	Optional<McqQuestion> findByIdWithSubjectAndTopic(@Param("id") Long id);

	@Query("""
			SELECT q FROM McqQuestion q
			JOIN FETCH q.subject s
			LEFT JOIN FETCH q.topic t
			WHERE q.id = :id
			  AND q.published = true
			  AND s.active = true
			  AND s.published = true
			  AND s.comingSoon = false
			  AND (t IS NULL OR t.published = true)
			""")
	Optional<McqQuestion> findPublishedById(@Param("id") Long id);

	@Query("""
			SELECT q FROM McqQuestion q
			JOIN FETCH q.subject s
			LEFT JOIN FETCH q.topic t
			WHERE q.id IN :ids
			  AND q.published = true
			  AND s.active = true
			  AND s.published = true
			  AND s.comingSoon = false
			  AND (t IS NULL OR t.published = true)
			""")
	List<McqQuestion> findAllPublishedByIdIn(@Param("ids") List<Long> ids);

	@Query(
			value = """
					SELECT q FROM McqQuestion q
					JOIN FETCH q.subject s
					LEFT JOIN FETCH q.topic t
					WHERE q.published = true
					  AND s.active = true
					  AND s.published = true
					  AND s.comingSoon = false
					  AND (t IS NULL OR t.published = true)
					  AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
					  AND (:topicSlug IS NULL OR (t IS NOT NULL AND LOWER(t.slug) = LOWER(:topicSlug)))
					  AND (:difficulty IS NULL OR q.difficulty = :difficulty)
					ORDER BY q.displayOrder ASC, q.id ASC
					""",
			countQuery = """
					SELECT COUNT(q) FROM McqQuestion q
					JOIN q.subject s
					LEFT JOIN q.topic t
					WHERE q.published = true
					  AND s.active = true
					  AND s.published = true
					  AND s.comingSoon = false
					  AND (t IS NULL OR t.published = true)
					  AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
					  AND (:topicSlug IS NULL OR (t IS NOT NULL AND LOWER(t.slug) = LOWER(:topicSlug)))
					  AND (:difficulty IS NULL OR q.difficulty = :difficulty)
					"""
	)
	Page<McqQuestion> searchPublishedQuestions(
			@Param("subjectSlug") String subjectSlug,
			@Param("topicSlug") String topicSlug,
			@Param("difficulty") Difficulty difficulty,
			Pageable pageable
	);

	@Query(
			value = """
					SELECT q FROM McqQuestion q
					JOIN FETCH q.subject s
					LEFT JOIN FETCH q.topic t
					WHERE (:subjectId IS NULL OR s.id = :subjectId)
					  AND (:topicId IS NULL OR (t IS NOT NULL AND t.id = :topicId))
					  AND (:difficulty IS NULL OR q.difficulty = :difficulty)
					  AND (:published IS NULL OR q.published = :published)
					ORDER BY q.displayOrder ASC, q.id DESC
					""",
			countQuery = """
					SELECT COUNT(q) FROM McqQuestion q
					JOIN q.subject s
					LEFT JOIN q.topic t
					WHERE (:subjectId IS NULL OR s.id = :subjectId)
					  AND (:topicId IS NULL OR (t IS NOT NULL AND t.id = :topicId))
					  AND (:difficulty IS NULL OR q.difficulty = :difficulty)
					  AND (:published IS NULL OR q.published = :published)
					"""
	)
	Page<McqQuestion> searchAdminQuestions(
			@Param("subjectId") Long subjectId,
			@Param("topicId") Long topicId,
			@Param("difficulty") Difficulty difficulty,
			@Param("published") Boolean published,
			Pageable pageable
	);

	@Query("""
			SELECT q.topic.id, COUNT(q) FROM McqQuestion q
			WHERE q.topic IS NOT NULL AND q.published = true
			GROUP BY q.topic.id
			""")
	List<Object[]> countPublishedByTopic();

	@Query("""
			SELECT q.topic.id, COUNT(q) FROM McqQuestion q
			WHERE q.topic IS NOT NULL
			GROUP BY q.topic.id
			""")
	List<Object[]> countAllByTopic();
}
