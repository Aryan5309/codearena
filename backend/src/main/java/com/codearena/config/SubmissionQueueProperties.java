package com.codearena.config;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuration properties for the TiDB-backed durable submission queue and shared
 * cross-replica provider concurrency / rate-limit guard.
 */
@Component
@ConfigurationProperties(prefix = "app.execution.queue")
public class SubmissionQueueProperties {

	private String providerName = "onlinecompiler";
	private boolean workerEnabled = false;
	private long workerIntervalMs = 500L;
	private int workerBatchSize = 4;
	private int leaseDurationSeconds = 90;
	private int runLeaseDurationSeconds = 60;
	private int maxAttempts = 3;
	private int maxRateLimitRetries = 5;
	private int maxConcurrency = 4;
	private int maxSubmitConcurrency = 3;
	private int maxRunConcurrency = 2;
	private int maxRequestsPerMinute = 50;
	private long baseBackoffSeconds = 3L;
	private long maxBackoffSeconds = 120L;
	private int maxPendingJobsPerUser = 5;

	@PostConstruct
	public void validate() {
		if (providerName == null || providerName.isBlank()) {
			throw new IllegalStateException("app.execution.queue.provider-name must not be blank.");
		}
		if (workerIntervalMs < 50L) {
			throw new IllegalStateException("app.execution.queue.worker-interval-ms must be >= 50.");
		}
		if (workerBatchSize < 1) {
			throw new IllegalStateException("app.execution.queue.worker-batch-size must be >= 1.");
		}
		if (leaseDurationSeconds < 15) {
			throw new IllegalStateException("app.execution.queue.lease-duration-seconds must be >= 15.");
		}
		if (runLeaseDurationSeconds < 10) {
			throw new IllegalStateException("app.execution.queue.run-lease-duration-seconds must be >= 10.");
		}
		if (maxAttempts < 1) {
			throw new IllegalStateException("app.execution.queue.max-attempts must be >= 1.");
		}
		if (maxRateLimitRetries < 0) {
			throw new IllegalStateException("app.execution.queue.max-rate-limit-retries must be >= 0.");
		}
		if (maxConcurrency < 1 || maxSubmitConcurrency < 1 || maxRunConcurrency < 1) {
			throw new IllegalStateException("Provider concurrency limits must be >= 1.");
		}
		if (maxSubmitConcurrency > maxConcurrency) {
			throw new IllegalStateException(
					"app.execution.queue.max-submit-concurrency must be <= max-concurrency."
			);
		}
		if (maxConcurrency > 1 && maxRunConcurrency >= maxConcurrency) {
			throw new IllegalStateException(
					"app.execution.queue.max-run-concurrency must be < max-concurrency to reserve capacity for graded submissions."
			);
		}
		if (maxRequestsPerMinute < 1) {
			throw new IllegalStateException("app.execution.queue.max-requests-per-minute must be >= 1.");
		}
		if (maxPendingJobsPerUser < 1) {
			throw new IllegalStateException("app.execution.queue.max-pending-jobs-per-user must be >= 1.");
		}
		if (baseBackoffSeconds < 1L || maxBackoffSeconds < baseBackoffSeconds) {
			throw new IllegalStateException("Invalid retry backoff configuration.");
		}
	}

	public String getProviderName() {
		return providerName;
	}

	public void setProviderName(String providerName) {
		this.providerName = providerName;
	}

	public boolean isWorkerEnabled() {
		return workerEnabled;
	}

	public void setWorkerEnabled(boolean workerEnabled) {
		this.workerEnabled = workerEnabled;
	}

	public long getWorkerIntervalMs() {
		return workerIntervalMs;
	}

	public void setWorkerIntervalMs(long workerIntervalMs) {
		this.workerIntervalMs = workerIntervalMs;
	}

	public int getWorkerBatchSize() {
		return workerBatchSize;
	}

	public void setWorkerBatchSize(int workerBatchSize) {
		this.workerBatchSize = workerBatchSize;
	}

	public int getLeaseDurationSeconds() {
		return leaseDurationSeconds;
	}

	public void setLeaseDurationSeconds(int leaseDurationSeconds) {
		this.leaseDurationSeconds = leaseDurationSeconds;
	}

	public int getRunLeaseDurationSeconds() {
		return runLeaseDurationSeconds;
	}

	public void setRunLeaseDurationSeconds(int runLeaseDurationSeconds) {
		this.runLeaseDurationSeconds = runLeaseDurationSeconds;
	}

	public int getMaxAttempts() {
		return maxAttempts;
	}

	public void setMaxAttempts(int maxAttempts) {
		this.maxAttempts = maxAttempts;
	}

	public int getMaxRateLimitRetries() {
		return maxRateLimitRetries;
	}

	public void setMaxRateLimitRetries(int maxRateLimitRetries) {
		this.maxRateLimitRetries = maxRateLimitRetries;
	}

	public int getMaxConcurrency() {
		return maxConcurrency;
	}

	public void setMaxConcurrency(int maxConcurrency) {
		this.maxConcurrency = maxConcurrency;
	}

	public int getMaxSubmitConcurrency() {
		return maxSubmitConcurrency;
	}

	public void setMaxSubmitConcurrency(int maxSubmitConcurrency) {
		this.maxSubmitConcurrency = maxSubmitConcurrency;
	}

	public int getMaxRunConcurrency() {
		return maxRunConcurrency;
	}

	public void setMaxRunConcurrency(int maxRunConcurrency) {
		this.maxRunConcurrency = maxRunConcurrency;
	}

	public int getMaxRequestsPerMinute() {
		return maxRequestsPerMinute;
	}

	public void setMaxRequestsPerMinute(int maxRequestsPerMinute) {
		this.maxRequestsPerMinute = maxRequestsPerMinute;
	}

	public long getBaseBackoffSeconds() {
		return baseBackoffSeconds;
	}

	public void setBaseBackoffSeconds(long baseBackoffSeconds) {
		this.baseBackoffSeconds = baseBackoffSeconds;
	}

	public long getMaxBackoffSeconds() {
		return maxBackoffSeconds;
	}

	public void setMaxBackoffSeconds(long maxBackoffSeconds) {
		this.maxBackoffSeconds = maxBackoffSeconds;
	}

	public int getMaxPendingJobsPerUser() {
		return maxPendingJobsPerUser;
	}

	public void setMaxPendingJobsPerUser(int maxPendingJobsPerUser) {
		this.maxPendingJobsPerUser = maxPendingJobsPerUser;
	}
}
