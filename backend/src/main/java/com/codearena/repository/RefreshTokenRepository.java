package com.codearena.repository;

import com.codearena.entity.RefreshToken;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for persisted {@link RefreshToken} records.
 */
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

	Optional<RefreshToken> findByTokenHash(String tokenHash);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT rt FROM RefreshToken rt JOIN FETCH rt.user WHERE rt.tokenHash = :tokenHash")
	Optional<RefreshToken> findByTokenHashForUpdate(@Param("tokenHash") String tokenHash);

	List<RefreshToken> findByFamilyId(String familyId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("UPDATE RefreshToken rt SET rt.revokedAt = :revokedAt WHERE rt.familyId = :familyId AND rt.revokedAt IS NULL")
	int revokeAllActiveByFamilyId(@Param("familyId") String familyId, @Param("revokedAt") Instant revokedAt);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("UPDATE RefreshToken rt SET rt.revokedAt = :revokedAt WHERE rt.user.id = :userId AND rt.revokedAt IS NULL")
	int revokeAllActiveByUserId(@Param("userId") Long userId, @Param("revokedAt") Instant revokedAt);

	@Query("SELECT MAX(COALESCE(rt.lastUsedAt, rt.createdAt)) FROM RefreshToken rt WHERE rt.user.id = :userId")
	Instant findLatestSessionActivityByUserId(@Param("userId") Long userId);
}
