package com.codearena.repository;

import com.codearena.entity.McqAttempt;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link McqAttempt} records.
 */
public interface McqAttemptRepository extends JpaRepository<McqAttempt, Long> {

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.user.id = :userId
			ORDER BY a.startedAt DESC, a.id DESC
			""")
	List<McqAttempt> findByUserIdOrderByStartedAtDesc(@Param("userId") Long userId);

	@Query("""
			SELECT a FROM McqAttempt a
			JOIN FETCH a.subject s
			LEFT JOIN FETCH a.topic t
			WHERE a.id = :attemptId AND a.user.id = :userId
			""")
	Optional<McqAttempt> findOwnedById(
			@Param("attemptId") Long attemptId,
			@Param("userId") Long userId
	);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("""
			SELECT a FROM McqAttempt a
			WHERE a.id = :attemptId AND a.user.id = :userId
			""")
	Optional<McqAttempt> findOwnedByIdForUpdate(
			@Param("attemptId") Long attemptId,
			@Param("userId") Long userId
	);

	@Query("SELECT COUNT(a) FROM McqAttempt a WHERE a.user.id = :userId AND a.submittedAt IS NOT NULL")
	long countSubmittedByUserId(@Param("userId") Long userId);
}
