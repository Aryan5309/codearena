package com.codearena.repository;

import com.codearena.entity.PasswordResetOtp;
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
 * Spring Data JPA repository for {@link PasswordResetOtp} records.
 */
public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtp, Long> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("""
			SELECT o FROM PasswordResetOtp o
			JOIN FETCH o.user
			WHERE LOWER(o.email) = LOWER(:email)
			  AND o.usedAt IS NULL
			  AND o.invalidatedAt IS NULL
			ORDER BY o.id DESC
			""")
	List<PasswordResetOtp> findActiveByEmailForUpdate(@Param("email") String email, Pageable pageable);

	Optional<PasswordResetOtp> findTopByUserIdOrderByIdDesc(Long userId);

	long countByUserIdAndCreatedAtAfter(Long userId, Instant since);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE PasswordResetOtp o
			SET o.invalidatedAt = :now
			WHERE o.user.id = :userId
			  AND o.usedAt IS NULL
			  AND o.invalidatedAt IS NULL
			""")
	int invalidateActiveByUserId(@Param("userId") Long userId, @Param("now") Instant now);
}
