package com.codearena.repository;

import com.codearena.entity.PendingRegistration;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Repository for {@link PendingRegistration} records awaiting email OTP verification.
 */
public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, Long> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("""
			SELECT p FROM PendingRegistration p
			WHERE LOWER(p.email) = LOWER(:email)
			  AND p.verifiedAt IS NULL
			  AND p.invalidatedAt IS NULL
			ORDER BY p.id DESC
			""")
	List<PendingRegistration> findActiveByEmailForUpdate(@Param("email") String email, Pageable pageable);

	Optional<PendingRegistration> findTopByEmailIgnoreCaseOrderByIdDesc(String email);

	long countByEmailIgnoreCaseAndCreatedAtAfter(String email, Instant since);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE PendingRegistration p
			SET p.invalidatedAt = :now
			WHERE LOWER(p.email) = LOWER(:email)
			  AND p.verifiedAt IS NULL
			  AND p.invalidatedAt IS NULL
			""")
	int invalidateActiveByEmail(@Param("email") String email, @Param("now") Instant now);
}
