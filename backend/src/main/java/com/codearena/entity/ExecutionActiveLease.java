package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Crash-safe cross-replica active execution lease row. Expired rows are reclaimed automatically
 * so a killed container can never leak global provider concurrency slots.
 */
@Entity
@Table(name = "execution_active_leases")
public class ExecutionActiveLease {

	public static final String SLOT_SUBMIT = "SUBMIT";
	public static final String SLOT_RUN = "RUN";

	@Id
	@Column(name = "lease_id", length = 64)
	private String leaseId;

	@Column(name = "provider_name", nullable = false, length = 40)
	private String providerName;

	@Column(name = "slot_type", nullable = false, length = 16)
	private String slotType;

	@Column(name = "owner_id", nullable = false, length = 80)
	private String ownerId;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	public ExecutionActiveLease() {
	}

	public ExecutionActiveLease(
			String leaseId,
			String providerName,
			String slotType,
			String ownerId,
			Instant expiresAt
	) {
		this.leaseId = leaseId;
		this.providerName = providerName;
		this.slotType = slotType;
		this.ownerId = ownerId;
		this.expiresAt = expiresAt;
	}

	public String getLeaseId() {
		return leaseId;
	}

	public String getProviderName() {
		return providerName;
	}

	public String getSlotType() {
		return slotType;
	}

	public String getOwnerId() {
		return ownerId;
	}

	public Instant getExpiresAt() {
		return expiresAt;
	}
}
