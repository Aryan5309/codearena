package com.codearena.repository;

import com.codearena.entity.Topic;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link Topic} records.
 */
public interface TopicRepository extends JpaRepository<Topic, Long> {

	List<Topic> findBySubjectIdOrderByDisplayOrderAscNameAsc(Long subjectId);

	@Query("""
			SELECT t FROM Topic t
			JOIN FETCH t.subject s
			WHERE s.slug = :subjectSlug
			  AND t.published = true
			  AND s.active = true
			  AND s.published = true
			  AND s.comingSoon = false
			ORDER BY t.displayOrder ASC, t.name ASC
			""")
	List<Topic> findPublishedBySubjectSlug(@Param("subjectSlug") String subjectSlug);

	@Query("""
			SELECT t FROM Topic t
			JOIN FETCH t.subject s
			WHERE LOWER(t.slug) = LOWER(:topicSlug)
			  AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
			  AND t.published = true
			  AND s.active = true
			  AND s.published = true
			  AND s.comingSoon = false
			ORDER BY t.displayOrder ASC, t.id ASC
			""")
	List<Topic> findPublishedBySlug(
			@Param("topicSlug") String topicSlug,
			@Param("subjectSlug") String subjectSlug
	);

	Optional<Topic> findByIdAndSubjectId(Long id, Long subjectId);

	boolean existsBySubjectIdAndSlugIgnoreCase(Long subjectId, String slug);

	boolean existsBySubjectIdAndSlugIgnoreCaseAndIdNot(Long subjectId, String slug, Long id);

	@Query("""
			SELECT t FROM Topic t
			JOIN FETCH t.subject s
			WHERE t.id = :id
			""")
	Optional<Topic> findByIdWithSubject(@Param("id") Long id);
}
