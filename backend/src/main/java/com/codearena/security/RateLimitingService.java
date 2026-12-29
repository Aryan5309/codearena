package com.codearena.security;

import com.codearena.config.RateLimitProperties;
import com.codearena.config.RateLimitProperties.EndpointLimit;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Service;

/**
 * Instance-local Bucket4j rate limiter protecting authentication and code-execution endpoints.
 *
 * <p>Note: Buckets are stored in JVM memory ({@link ConcurrentHashMap}). This suits single-instance
 * deployments (such as a single Render service). Multi-instance horizontal scaling would require a
 * distributed Bucket4j ProxyManager backed by Redis or JDBC.
 */
@Service
public class RateLimitingService {

	private static final long MIN_IDLE_EVICTION_SECONDS = 300L;

	private final RateLimitProperties properties;
	private final ConcurrentHashMap<String, BucketEntry> buckets = new ConcurrentHashMap<>();

	public RateLimitingService(RateLimitProperties properties) {
		this.properties = properties;
	}

	public RateLimitDecision tryConsume(RateLimitPolicy policy, String clientKey) {
		if (!properties.isEnabled()) {
			return new RateLimitDecision(true, Long.MAX_VALUE, 0L);
		}

		EndpointLimit limit = resolveLimit(policy);
		String bucketKey = policy.name() + ":" + clientKey;
		long nowNanos = System.nanoTime();

		evictIfNeeded(nowNanos);

		BucketEntry entry = buckets.compute(bucketKey, (key, existing) -> {
			if (existing == null || existing.matches(limit)) {
				if (existing != null) {
					existing.touch(nowNanos);
					return existing;
				}
				return createEntry(limit, nowNanos);
			}
			return createEntry(limit, nowNanos);
		});

		ConsumptionProbe probe = entry.bucket().tryConsumeAndReturnRemaining(1);
		if (probe.isConsumed()) {
			return new RateLimitDecision(true, probe.getRemainingTokens(), 0L);
		}

		long waitNanos = Math.max(0L, probe.getNanosToWaitForRefill());
		long retryAfterSeconds = Math.max(1L, (waitNanos + 999_999_999L) / 1_000_000_000L);
		return new RateLimitDecision(false, 0L, retryAfterSeconds);
	}

	private EndpointLimit resolveLimit(RateLimitPolicy policy) {
		return switch (policy) {
			case AUTH_LOGIN -> properties.getLogin();
			case AUTH_REGISTER -> properties.getRegister();
			case AUTH_FORGOT_PASSWORD -> properties.getForgotPassword();
			case AUTH_RESET_PASSWORD -> properties.getResetPassword();
			case AUTH_REFRESH -> properties.getRefresh();
			case AUTH_LOGOUT -> properties.getLogout();
			case AUTH_CHECK_USERNAME -> properties.getCheckUsername();
			case AUTH_REGISTER_VERIFY_OTP -> properties.getRegisterVerifyOtp();
			case SUPPORT_CONTACT -> properties.getSupportContact();
			case EXECUTION_RUN -> properties.getRun();
			case EXECUTION_SUBMIT -> properties.getSubmit();
			case SQL_RUN -> properties.getSqlRun();
			case SQL_SUBMIT -> properties.getSqlSubmit();
			case MCQ_SUBMIT -> properties.getMcqSubmit();
			case MCQ_ATTEMPT_CREATE -> properties.getMcqAttemptCreate();
			case MCQ_ATTEMPT_SUBMIT -> properties.getMcqAttemptSubmit();
			case DIAGNOSTICS_JAVA -> properties.getDiagnosticsJava();
		};
	}

	private BucketEntry createEntry(EndpointLimit limit, long nowNanos) {
		Bandwidth bandwidth = Bandwidth.builder()
				.capacity(limit.getCapacity())
				.refillGreedy(
						limit.getRefillTokens(),
						Duration.ofSeconds(limit.getRefillPeriodSeconds())
				)
				.build();

		Bucket bucket = Bucket.builder()
				.addLimit(bandwidth)
				.build();

		long idleTtlSeconds = Math.max(MIN_IDLE_EVICTION_SECONDS, limit.getRefillPeriodSeconds() * 2L);
		return new BucketEntry(
				bucket,
				limit.getCapacity(),
				limit.getRefillTokens(),
				limit.getRefillPeriodSeconds(),
				Duration.ofSeconds(idleTtlSeconds).toNanos(),
				new AtomicLong(nowNanos)
		);
	}

	private void evictIfNeeded(long nowNanos) {
		int maxBuckets = properties.getMaxTrackedBuckets();
		if (buckets.size() < maxBuckets) {
			return;
		}

		buckets.entrySet().removeIf(e ->
				nowNanos - e.getValue().lastAccessedNanos().get() > e.getValue().idleTtlNanos()
		);

		if (buckets.size() < maxBuckets) {
			return;
		}

		int targetEvictions = Math.max(1, maxBuckets / 10);
		List<String> oldestKeys = buckets.entrySet().stream()
				.sorted(Comparator.comparingLong(e -> e.getValue().lastAccessedNanos().get()))
				.limit(targetEvictions)
				.map(Map.Entry::getKey)
				.toList();
		for (String key : oldestKeys) {
			buckets.remove(key);
		}
	}

	public enum RateLimitPolicy {
		AUTH_LOGIN("Too many login attempts."),
		AUTH_REGISTER("Too many registration attempts."),
		AUTH_FORGOT_PASSWORD("Too many password reset requests."),
		AUTH_RESET_PASSWORD("Too many password reset attempts."),
		AUTH_REFRESH("Too many session refresh requests."),
		AUTH_LOGOUT("Too many logout requests."),
		AUTH_CHECK_USERNAME("Too many username checks."),
		AUTH_REGISTER_VERIFY_OTP("Too many verification attempts."),
		SUPPORT_CONTACT("Too many support messages."),
		EXECUTION_RUN("Too many code run requests."),
		EXECUTION_SUBMIT("Too many solution submissions."),
		SQL_RUN("Too many SQL run requests."),
		SQL_SUBMIT("Too many SQL submissions."),
		MCQ_SUBMIT("Too many MCQ answer submissions."),
		MCQ_ATTEMPT_CREATE("Too many MCQ quiz creation requests."),
		MCQ_ATTEMPT_SUBMIT("Too many MCQ quiz submissions."),
		DIAGNOSTICS_JAVA("Too many Java diagnostic requests.");

		private final String rejectionPrefix;

		RateLimitPolicy(String rejectionPrefix) {
			this.rejectionPrefix = rejectionPrefix;
		}

		public String getRejectionPrefix() {
			return rejectionPrefix;
		}
	}

	public record RateLimitDecision(boolean allowed, long remainingTokens, long retryAfterSeconds) {
	}

	private record BucketEntry(
			Bucket bucket,
			long capacity,
			long refillTokens,
			long refillPeriodSeconds,
			long idleTtlNanos,
			AtomicLong lastAccessedNanos
	) {
		boolean matches(EndpointLimit limit) {
			return capacity == limit.getCapacity()
					&& refillTokens == limit.getRefillTokens()
					&& refillPeriodSeconds == limit.getRefillPeriodSeconds();
		}

		void touch(long nowNanos) {
			lastAccessedNanos.set(nowNanos);
		}
	}
}
