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
 * Stores every student submission attempt for auditability and submission history.
 */
@Entity
@Table(name = "submissions")
public class Submission {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false)
	private Problem problem;

	@Column(name = "language", nullable = false, length = 30)
	private String language;

	@Column(name = "source_code", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String sourceCode;

	@Enumerated(EnumType.STRING)
	@Column(name = "verdict", nullable = false, length = 30)
	private SubmissionVerdict verdict;

	@Column(name = "execution_time_ms")
	private Integer executionTimeMs;

	@Column(name = "memory_used_kb")
	private Integer memoryUsedKb;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded = 0;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	public Submission() {
	}

	@PrePersist
	@PreUpdate
	private void validateXpInvariants() {
		if (xpAwarded == null || xpAwarded < 0) {
			throw new IllegalStateException("xpAwarded must be non-negative.");
		}
		if (verdict != SubmissionVerdict.ACCEPTED && xpAwarded != 0) {
			throw new IllegalStateException("Failed submissions must always have xpAwarded = 0.");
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

	public Problem getProblem() {
		return problem;
	}

	public void setProblem(Problem problem) {
		this.problem = problem;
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

	public SubmissionVerdict getVerdict() {
		return verdict;
	}

	public void setVerdict(SubmissionVerdict verdict) {
		this.verdict = verdict;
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

	public Instant getCreatedAt() {
		return createdAt;
	}
}
