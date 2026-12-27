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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Immutable submission history record for a student's {@link SqlChallenge} attempt.
 * Enforces XP invariants defensively: failed submissions must never carry XP.
 */
@Entity
@Table(name = "sql_submissions")
public class SqlSubmission {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "challenge_id", nullable = false)
	private SqlChallenge challenge;

	@Column(name = "query_text", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String queryText;

	@Enumerated(EnumType.STRING)
	@Column(name = "verdict", nullable = false, length = 30)
	private SqlSubmissionVerdict verdict;

	@Column(name = "passed_count", nullable = false)
	private Integer passedCount = 0;

	@Column(name = "total_count", nullable = false)
	private Integer totalCount = 0;

	@Column(name = "failed_case_order")
	private Integer failedCaseOrder;

	@Column(name = "execution_time_ms")
	private Integer executionTimeMs;

	@Column(name = "error_message", length = 500)
	private String errorMessage;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded = 0;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	public SqlSubmission() {
	}

	@PrePersist
	@PreUpdate
	private void validateInvariants() {
		if (xpAwarded == null || xpAwarded < 0) {
			throw new IllegalStateException("SQL submission xpAwarded must be non-negative.");
		}
		if (verdict != SqlSubmissionVerdict.ACCEPTED && xpAwarded != 0) {
			throw new IllegalStateException("Non-ACCEPTED SQL submissions must always have xpAwarded = 0.");
		}
		if (passedCount == null || passedCount < 0 || totalCount == null || totalCount < 0) {
			throw new IllegalStateException("SQL submission counts must be non-negative.");
		}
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

	public SqlChallenge getChallenge() {
		return challenge;
	}

	public void setChallenge(SqlChallenge challenge) {
		this.challenge = challenge;
	}

	public String getQueryText() {
		return queryText;
	}

	public void setQueryText(String queryText) {
		this.queryText = queryText;
	}

	public SqlSubmissionVerdict getVerdict() {
		return verdict;
	}

	public void setVerdict(SqlSubmissionVerdict verdict) {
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

	public String getErrorMessage() {
		return errorMessage;
	}

	public void setErrorMessage(String errorMessage) {
		this.errorMessage = errorMessage;
	}

	public Integer getXpAwarded() {
		return xpAwarded;
	}

	public void setXpAwarded(Integer xpAwarded) {
		this.xpAwarded = xpAwarded;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
