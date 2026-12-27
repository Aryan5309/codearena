package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Shared cross-replica provider rate-limit window and Retry-After cooldown row.
 */
@Entity
@Table(name = "execution_provider_state")
public class ExecutionProviderState {

	@Id
	@Column(name = "provider_name", length = 40)
	private String providerName;

	@Column(name = "window_started_at", nullable = false)
	private Instant windowStartedAt;

	@Column(name = "window_request_count", nullable = false)
	private Integer windowRequestCount = 0;

	@Column(name = "cooldown_until")
	private Instant cooldownUntil;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public ExecutionProviderState() {
	}

	public ExecutionProviderState(String providerName, Instant now) {
		this.providerName = providerName;
		this.windowStartedAt = now;
		this.windowRequestCount = 0;
		this.updatedAt = now;
	}

	public String getProviderName() {
		return providerName;
	}

	public Instant getWindowStartedAt() {
		return windowStartedAt;
	}

	public void setWindowStartedAt(Instant windowStartedAt) {
		this.windowStartedAt = windowStartedAt;
	}

	public Integer getWindowRequestCount() {
		return windowRequestCount;
	}

	public void setWindowRequestCount(Integer windowRequestCount) {
		this.windowRequestCount = windowRequestCount;
	}

	public Instant getCooldownUntil() {
		return cooldownUntil;
	}

	public void setCooldownUntil(Instant cooldownUntil) {
		this.cooldownUntil = cooldownUntil;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public void setUpdatedAt(Instant updatedAt) {
		this.updatedAt = updatedAt;
	}
}
