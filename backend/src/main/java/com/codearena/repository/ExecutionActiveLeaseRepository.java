package com.codearena.repository;

import com.codearena.entity.ExecutionActiveLease;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExecutionActiveLeaseRepository extends JpaRepository<ExecutionActiveLease, String> {

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			DELETE FROM ExecutionActiveLease l
			WHERE l.providerName = :providerName
			  AND l.expiresAt <= :now
			""")
	int deleteExpiredByProvider(@Param("providerName") String providerName, @Param("now") Instant now);

	@Query("""
			SELECT COUNT(l) FROM ExecutionActiveLease l
			WHERE l.providerName = :providerName
			  AND l.expiresAt > :now
			""")
	long countActiveByProvider(@Param("providerName") String providerName, @Param("now") Instant now);

	@Query("""
			SELECT COUNT(l) FROM ExecutionActiveLease l
			WHERE l.providerName = :providerName
			  AND l.slotType = :slotType
			  AND l.expiresAt > :now
			""")
	long countActiveByProviderAndSlot(
			@Param("providerName") String providerName,
			@Param("slotType") String slotType,
			@Param("now") Instant now
	);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("DELETE FROM ExecutionActiveLease l WHERE l.leaseId = :leaseId")
	int deleteByLeaseId(@Param("leaseId") String leaseId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE ExecutionActiveLease l
			SET l.expiresAt = :newExpiresAt
			WHERE l.leaseId = :leaseId
			  AND l.expiresAt > :now
			""")
	int renewLease(
			@Param("leaseId") String leaseId,
			@Param("now") Instant now,
			@Param("newExpiresAt") Instant newExpiresAt
	);
}
