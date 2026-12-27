package com.codearena.service;

import com.codearena.config.SubmissionQueueProperties;
import com.codearena.entity.ExecutionActiveLease;
import com.codearena.entity.ExecutionProviderState;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.repository.ExecutionActiveLeaseRepository;
import com.codearena.repository.ExecutionProviderStateRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Shared DB-backed provider concurrency, per-request RPM window, and global Retry-After cooldown
 * coordinator across all backend replicas (no Redis required).
 *
 * <p>Every critical state mutation runs inside a short {@code REQUIRES_NEW} transaction guarded
 * by {@link DbConflictRetry} for transient lock / TiDB write-conflict errors. No external HTTP
 * call ever executes inside a database transaction.
 */
@Service
public class ProviderExecutionCoordinator {

	private static final Duration RPM_WINDOW = Duration.ofSeconds(60);

	private final ExecutionProviderStateRepository stateRepository;
	private final ExecutionActiveLeaseRepository leaseRepository;
	private final SubmissionQueueProperties properties;
	private final TransactionTemplate writeTx;
	private final TransactionTemplate readTx;

	public ProviderExecutionCoordinator(
			ExecutionProviderStateRepository stateRepository,
			ExecutionActiveLeaseRepository leaseRepository,
			SubmissionQueueProperties properties,
			PlatformTransactionManager transactionManager
	) {
		this.stateRepository = stateRepository;
		this.leaseRepository = leaseRepository;
		this.properties = properties;
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.readTx = new TransactionTemplate(transactionManager);
		this.readTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.readTx.setReadOnly(true);
	}

	/**
	 * Acquires a shared cross-replica concurrency lease WITHOUT deducting RPM budget.
	 * Actual RPM units are consumed immediately before each outbound {@code POST /submissions}
	 * via {@link #consumeRpmUnitOrThrow()}, ensuring compilation short-circuits never leak quota.
	 */
	public Optional<AcquiredLease> tryAcquireConcurrencyLease(String slotType, String ownerId) {
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			String provider = properties.getProviderName();

			ExecutionProviderState state = stateRepository.findByProviderNameForUpdate(provider)
					.orElseGet(() -> stateRepository.saveAndFlush(new ExecutionProviderState(provider, now)));

			leaseRepository.deleteExpiredByProvider(provider, now);

			if (state.getCooldownUntil() != null && state.getCooldownUntil().isAfter(now)) {
				return Optional.empty();
			}

			long totalActive = leaseRepository.countActiveByProvider(provider, now);
			if (totalActive >= properties.getMaxConcurrency()) {
				return Optional.empty();
			}

			long slotActive = leaseRepository.countActiveByProviderAndSlot(provider, slotType, now);
			int slotCap = ExecutionActiveLease.SLOT_RUN.equals(slotType)
					? properties.getMaxRunConcurrency()
					: properties.getMaxSubmitConcurrency();
			if (slotActive >= slotCap) {
				return Optional.empty();
			}

			int leaseSeconds = ExecutionActiveLease.SLOT_RUN.equals(slotType)
					? properties.getRunLeaseDurationSeconds()
					: properties.getLeaseDurationSeconds();
			String leaseId = UUID.randomUUID().toString();
			Instant expiresAt = now.plusSeconds(leaseSeconds);
			leaseRepository.save(new ExecutionActiveLease(leaseId, provider, slotType, ownerId, expiresAt));

			return Optional.of(new AcquiredLease(leaseId, slotType, expiresAt));
		}));
	}

	/**
	 * Consumes exactly 1 RPM quota unit for an imminent outbound {@code POST /submissions} request,
	 * rolling the 60-second window atomically when expired. Throws {@link ExecutionRateLimitedException}
	 * if global cooldown is active or the shared RPM budget is exhausted.
	 */
	public void consumeRpmUnitOrThrow() {
		Long retryAfter = tryConsumeRpmUnits(1);
		if (retryAfter != null) {
			throw new ExecutionRateLimitedException(
					"Code execution provider rate budget is temporarily exhausted. Waiting to retry.",
					retryAfter
			);
		}
	}

	/**
	 * Attempts to consume {@code units} RPM quota units atomically.
	 * Returns {@code null} when permitted, or positive retry-after seconds when denied.
	 */
	public Long tryConsumeRpmUnits(int units) {
		int cost = Math.max(1, units);
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			String provider = properties.getProviderName();

			ExecutionProviderState state = stateRepository.findByProviderNameForUpdate(provider)
					.orElseGet(() -> stateRepository.saveAndFlush(new ExecutionProviderState(provider, now)));

			if (state.getCooldownUntil() != null && state.getCooldownUntil().isAfter(now)) {
				return Math.max(1L, Duration.between(now, state.getCooldownUntil()).toSeconds() + 1L);
			}

			if (state.getWindowStartedAt() == null
					|| !state.getWindowStartedAt().plus(RPM_WINDOW).isAfter(now)) {
				state.setWindowStartedAt(now);
				state.setWindowRequestCount(0);
			}

			int currentCount = state.getWindowRequestCount() != null ? state.getWindowRequestCount() : 0;
			if (currentCount + cost > properties.getMaxRequestsPerMinute()) {
				Instant windowEnds = state.getWindowStartedAt().plus(RPM_WINDOW);
				long waitSeconds = Math.max(1L, Duration.between(now, windowEnds).toSeconds() + 1L);
				return Math.min(properties.getMaxBackoffSeconds(), waitSeconds);
			}

			state.setWindowRequestCount(currentCount + cost);
			state.setUpdatedAt(now);
			stateRepository.save(state);
			return null;
		}));
	}

	/**
	 * Backward-compatible atomic acquire of BOTH a concurrency lease and {@code estimatedProviderRequests} RPM units.
	 */
	public Optional<AcquiredLease> tryAcquire(String slotType, String ownerId, int estimatedProviderRequests) {
		int cost = Math.max(1, estimatedProviderRequests);
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			String provider = properties.getProviderName();

			ExecutionProviderState state = stateRepository.findByProviderNameForUpdate(provider)
					.orElseGet(() -> stateRepository.saveAndFlush(new ExecutionProviderState(provider, now)));

			leaseRepository.deleteExpiredByProvider(provider, now);

			if (state.getCooldownUntil() != null && state.getCooldownUntil().isAfter(now)) {
				return Optional.empty();
			}

			long totalActive = leaseRepository.countActiveByProvider(provider, now);
			if (totalActive >= properties.getMaxConcurrency()) {
				return Optional.empty();
			}

			long slotActive = leaseRepository.countActiveByProviderAndSlot(provider, slotType, now);
			int slotCap = ExecutionActiveLease.SLOT_RUN.equals(slotType)
					? properties.getMaxRunConcurrency()
					: properties.getMaxSubmitConcurrency();
			if (slotActive >= slotCap) {
				return Optional.empty();
			}

			if (state.getWindowStartedAt() == null
					|| !state.getWindowStartedAt().plus(RPM_WINDOW).isAfter(now)) {
				state.setWindowStartedAt(now);
				state.setWindowRequestCount(0);
			}

			int currentCount = state.getWindowRequestCount() != null ? state.getWindowRequestCount() : 0;
			if (currentCount + cost > properties.getMaxRequestsPerMinute()) {
				return Optional.empty();
			}

			state.setWindowRequestCount(currentCount + cost);
			state.setUpdatedAt(now);
			stateRepository.save(state);

			int leaseSeconds = ExecutionActiveLease.SLOT_RUN.equals(slotType)
					? properties.getRunLeaseDurationSeconds()
					: properties.getLeaseDurationSeconds();
			String leaseId = UUID.randomUUID().toString();
			Instant expiresAt = now.plusSeconds(leaseSeconds);
			leaseRepository.save(new ExecutionActiveLease(leaseId, provider, slotType, ownerId, expiresAt));

			return Optional.of(new AcquiredLease(leaseId, slotType, expiresAt));
		}));
	}

	public boolean renewLease(String leaseId, String slotType) {
		if (leaseId == null || leaseId.isBlank()) {
			return false;
		}
		int leaseSeconds = ExecutionActiveLease.SLOT_RUN.equals(slotType)
				? properties.getRunLeaseDurationSeconds()
				: properties.getLeaseDurationSeconds();
		Integer updated = DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			return leaseRepository.renewLease(leaseId, now, now.plusSeconds(leaseSeconds));
		}));
		return updated != null && updated == 1;
	}

	public void release(String leaseId) {
		if (leaseId == null || leaseId.isBlank()) {
			return;
		}
		DbConflictRetry.execute(() -> {
			writeTx.executeWithoutResult(status -> leaseRepository.deleteByLeaseId(leaseId));
			return null;
		});
	}

	public Instant recordProviderCooldown(long retryAfterSeconds) {
		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			Instant now = Instant.now();
			String provider = properties.getProviderName();
			long clampedSeconds = Math.max(1L, Math.min(properties.getMaxBackoffSeconds(), retryAfterSeconds));
			Instant candidateUntil = now.plusSeconds(clampedSeconds);

			ExecutionProviderState state = stateRepository.findByProviderNameForUpdate(provider)
					.orElseGet(() -> stateRepository.saveAndFlush(new ExecutionProviderState(provider, now)));

			if (state.getCooldownUntil() == null || candidateUntil.isAfter(state.getCooldownUntil())) {
				state.setCooldownUntil(candidateUntil);
			}
			state.setUpdatedAt(now);
			stateRepository.save(state);
			return state.getCooldownUntil();
		}));
	}

	public long getRemainingCooldownSeconds() {
		return readTx.execute(status -> {
			Instant now = Instant.now();
			return stateRepository.findById(properties.getProviderName())
					.map(ExecutionProviderState::getCooldownUntil)
					.filter(until -> until.isAfter(now))
					.map(until -> Math.max(1L, Duration.between(now, until).toSeconds() + 1L))
					.orElse(0L);
		});
	}

	public record AcquiredLease(String leaseId, String slotType, Instant expiresAt) {
	}
}
