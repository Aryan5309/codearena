package com.codearena.repository;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlChallengeMode;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link SqlChallenge} entities.
 */
public interface SqlChallengeRepository extends JpaRepository<SqlChallenge, Long> {

	boolean existsBySlugIgnoreCase(String slug);

	Optional<SqlChallenge> findBySlugIgnoreCase(String slug);

	@Query("""
			SELECT c FROM SqlChallenge c
			JOIN FETCH c.subject s
			LEFT JOIN FETCH c.topic t
			WHERE c.slug = :slug
				AND c.published = true
				AND s.active = true
				AND s.published = true
				AND s.comingSoon = false
				AND (t IS NULL OR t.published = true)
			""")
	Optional<SqlChallenge> findPublishedBySlug(@Param("slug") String slug);

	@Query("""
			SELECT c FROM SqlChallenge c
			JOIN FETCH c.subject s
			LEFT JOIN FETCH c.topic t
			WHERE c.id = :id
			""")
	Optional<SqlChallenge> findByIdWithSubjectAndTopic(@Param("id") Long id);

	@Query(
			value = """
					SELECT c FROM SqlChallenge c
					JOIN FETCH c.subject s
					LEFT JOIN FETCH c.topic t
					WHERE c.published = true
						AND s.active = true
						AND s.published = true
						AND s.comingSoon = false
						AND (t IS NULL OR t.published = true)
						AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
						AND (:topicSlug IS NULL OR (t IS NOT NULL AND LOWER(t.slug) = LOWER(:topicSlug)))
						AND (:difficulty IS NULL OR c.difficulty = :difficulty)
					ORDER BY c.displayOrder ASC, c.id ASC
					""",
			countQuery = """
					SELECT COUNT(c) FROM SqlChallenge c
					JOIN c.subject s
					LEFT JOIN c.topic t
					WHERE c.published = true
						AND s.active = true
						AND s.published = true
						AND s.comingSoon = false
						AND (t IS NULL OR t.published = true)
						AND (:subjectSlug IS NULL OR LOWER(s.slug) = LOWER(:subjectSlug))
						AND (:topicSlug IS NULL OR (t IS NOT NULL AND LOWER(t.slug) = LOWER(:topicSlug)))
						AND (:difficulty IS NULL OR c.difficulty = :difficulty)
					"""
	)
	Page<SqlChallenge> searchPublished(
			@Param("subjectSlug") String subjectSlug,
			@Param("topicSlug") String topicSlug,
			@Param("difficulty") Difficulty difficulty,
			Pageable pageable
	);

	@Query(
			value = """
					SELECT c FROM SqlChallenge c
					JOIN FETCH c.subject s
					LEFT JOIN FETCH c.topic t
					WHERE (:subjectId IS NULL OR s.id = :subjectId)
						AND (:topicId IS NULL OR (t IS NOT NULL AND t.id = :topicId))
						AND (:difficulty IS NULL OR c.difficulty = :difficulty)
						AND (:mode IS NULL OR c.challengeMode = :mode)
						AND (:published IS NULL OR c.published = :published)
					ORDER BY c.displayOrder ASC, c.id DESC
					""",
			countQuery = """
					SELECT COUNT(c) FROM SqlChallenge c
					JOIN c.subject s
					LEFT JOIN c.topic t
					WHERE (:subjectId IS NULL OR s.id = :subjectId)
						AND (:topicId IS NULL OR (t IS NOT NULL AND t.id = :topicId))
						AND (:difficulty IS NULL OR c.difficulty = :difficulty)
						AND (:mode IS NULL OR c.challengeMode = :mode)
						AND (:published IS NULL OR c.published = :published)
					"""
	)
	Page<SqlChallenge> searchAdmin(
			@Param("subjectId") Long subjectId,
			@Param("topicId") Long topicId,
			@Param("difficulty") Difficulty difficulty,
			@Param("mode") SqlChallengeMode mode,
			@Param("published") Boolean published,
			Pageable pageable
	);
}
