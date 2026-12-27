package com.codearena.repository;

import com.codearena.entity.Subject;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for {@link Subject} records.
 */
public interface SubjectRepository extends JpaRepository<Subject, Long> {

	List<Subject> findByActiveTrueOrderByDisplayOrderAscNameAsc();

	List<Subject> findAllByOrderByDisplayOrderAscNameAsc();

	List<Subject> findByCategoryAndActiveTrueOrderByDisplayOrderAscNameAsc(String category);

	Optional<Subject> findBySlugAndActiveTrue(String slug);

	Optional<Subject> findBySlugIgnoreCase(String slug);

	boolean existsBySlugIgnoreCase(String slug);

	boolean existsBySlugIgnoreCaseAndIdNot(String slug, Long id);

	long countByComingSoonTrueAndActiveTrue();
}
