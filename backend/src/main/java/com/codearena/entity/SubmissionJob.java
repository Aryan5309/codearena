package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Durable queued/running/terminal submission job persisted in TiDB ({@code submission_jobs}).
 * Preserves V5 {@code submissions} table invariants untouched while providing restart recovery,
 * lease ownership, retry backoff, and per-user idempotency.
 */
@Entity
@Table(name = "submission_jobs")
public class SubmissionJob {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false)
	private Problem problem;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "submission_id")
	private Submission submission;

	@Column(name = "idempotency_key", nullable = false, length = 100)
	private String idempotencyKey;

	@Column(name = "request_hash", length = 64)
	private String requestHash;

	@Column(name = "language", nullable = false, length = 30)
	private String language;

	@Column(name = "source_code", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String sourceCode;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false, length = 30)
	private SubmissionJobStatus status = SubmissionJobStatus.QUEUED;

	@Enumerated(EnumType.STRING)
	@Column(name = "verdict", length = 30)
	private SubmissionVerdict verdict;

	@Column(name = "passed_count")
	private Integer passedCount;

	@Column(name = "total_count")
	private Integer totalCount;

	@Column(name = "failed_case_order")
	private Integer failedCaseOrder;

	@Column(name = "execution_time_ms")
	private Integer executionTimeMs;

	@Column(name = "memory_used_kb")
	private Integer memoryUsedKb;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded = 0;

	@Column(name = "newly_solved", nullable = false)
	private Boolean newlySolved = false;

	@Column(name = "compile_output", columnDefinition = "TEXT")
	private String compileOutput;

	@Column(name = "runtime_error", columnDefinition = "TEXT")
	private String runtimeError;

	@Column(name = "error_message", length = 500)
	private String errorMessage;

	@Column(name = "attempt_count", nullable = false)
	private Integer attemptCount = 0;

	@Column(name = "max_attempts", nullable = false)
	private Integer maxAttempts = 3;

	@Column(name = "rate_limit_retries", nullable = false)
	private Integer rateLimitRetries = 0;

	@Column(name = "max_rate_limit_retries", nullable = false)
	private Integer maxRateLimitRetries = 5;

	@Column(name = "next_attempt_at")
	private Instant nextAttemptAt;

	@Column(name = "lease_owner", length = 80)
	private String leaseOwner;

	@Column(name = "lease_token", length = 64)
	private String leaseToken;

	@Column(name = "lease_expires_at")
	private Instant leaseExpiresAt;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "started_at")
	private Instant startedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	public SubmissionJob() {
	}

	public Long getId() {
		return id;
	}

	public User getUser() {
		return user;
	}

	public void setUser(User user) {
		this.user = user;
	}

	public Problem getProblem() {
		return problem;
	}

	public void setProblem(Problem problem) {
		this.problem = problem;
	}

	public Submission getSubmission() {
		return submission;
	}

	public void setSubmission(Submission submission) {
		this.submission = submission;
	}

	public String getIdempotencyKey() {
		return idempotencyKey;
	}

	public void setIdempotencyKey(String idempotencyKey) {
		this.idempotencyKey = idempotencyKey;
	}

	public String getRequestHash() {
		return requestHash;
	}

	public void setRequestHash(String requestHash) {
		this.requestHash = requestHash;
	}

	public String getLanguage() {
		return language;
	}

	public void setLanguage(String language) {
		this.language = language;
	}

	public String getSourceCode() {
		return sourceCode;
	}

	public void setSourceCode(String sourceCode) {
		this.sourceCode = sourceCode;
	}

	public SubmissionJobStatus getStatus() {
		return status;
	}

	public void setStatus(SubmissionJobStatus status) {
		this.status = status;
	}

	public SubmissionVerdict getVerdict() {
		return verdict;
	}

	public void setVerdict(SubmissionVerdict verdict) {
		this.verdict = verdict;
	}

	public Integer getPassedCount() {
		return passedCount;
	}

	public void setPassedCount(Integer passedCount) {
		this.passedCount = passedCount;
	}

	public Integer getTotalCount() {
		return totalCount;
	}

	public void setTotalCount(Integer totalCount) {
		this.totalCount = totalCount;
	}

	public Integer getFailedCaseOrder() {
		return failedCaseOrder;
	}

	public void setFailedCaseOrder(Integer failedCaseOrder) {
		this.failedCaseOrder = failedCaseOrder;
	}

	public Integer getExecutionTimeMs() {
		return executionTimeMs;
	}

	public void setExecutionTimeMs(Integer executionTimeMs) {
		this.executionTimeMs = executionTimeMs;
	}

	public Integer getMemoryUsedKb() {
		return memoryUsedKb;
	}

	public void setMemoryUsedKb(Integer memoryUsedKb) {
		this.memoryUsedKb = memoryUsedKb;
	}

	public Integer getXpAwarded() {
		return xpAwarded;
	}

	public void setXpAwarded(Integer xpAwarded) {
		this.xpAwarded = xpAwarded;
	}

	public Boolean getNewlySolved() {
		return newlySolved;
	}

	public void setNewlySolved(Boolean newlySolved) {
		this.newlySolved = newlySolved;
	}

	public String getCompileOutput() {
		return compileOutput;
	}

	public void setCompileOutput(String compileOutput) {
		this.compileOutput = compileOutput;
	}

	public String getRuntimeError() {
		return runtimeError;
	}

	public void setRuntimeError(String runtimeError) {
		this.runtimeError = runtimeError;
	}

	public String getErrorMessage() {
		return errorMessage;
	}

	public void setErrorMessage(String errorMessage) {
		this.errorMessage = errorMessage;
	}

	public Integer getAttemptCount() {
		return attemptCount;
	}

	public void setAttemptCount(Integer attemptCount) {
		this.attemptCount = attemptCount;
	}

	public Integer getMaxAttempts() {
		return maxAttempts;
	}

	public void setMaxAttempts(Integer maxAttempts) {
		this.maxAttempts = maxAttempts;
	}

	public Integer getRateLimitRetries() {
		return rateLimitRetries;
	}

	public void setRateLimitRetries(Integer rateLimitRetries) {
		this.rateLimitRetries = rateLimitRetries;
	}

	public Integer getMaxRateLimitRetries() {
		return maxRateLimitRetries;
	}

	public void setMaxRateLimitRetries(Integer maxRateLimitRetries) {
		this.maxRateLimitRetries = maxRateLimitRetries;
	}

	public Instant getNextAttemptAt() {
		return nextAttemptAt;
	}

	public void setNextAttemptAt(Instant nextAttemptAt) {
		this.nextAttemptAt = nextAttemptAt;
	}

	public String getLeaseOwner() {
		return leaseOwner;
	}

	public void setLeaseOwner(String leaseOwner) {
		this.leaseOwner = leaseOwner;
	}

	public String getLeaseToken() {
		return leaseToken;
	}

	public void setLeaseToken(String leaseToken) {
		this.leaseToken = leaseToken;
	}

	public Instant getLeaseExpiresAt() {
		return leaseExpiresAt;
	}

	public void setLeaseExpiresAt(Instant leaseExpiresAt) {
		this.leaseExpiresAt = leaseExpiresAt;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getStartedAt() {
		return startedAt;
	}

	public void setStartedAt(Instant startedAt) {
		this.startedAt = startedAt;
	}

	public Instant getCompletedAt() {
		return completedAt;
	}

	public void setCompletedAt(Instant completedAt) {
		this.completedAt = completedAt;
	}
}
