package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * Tracks a student's persistent progressive hint unlock state for a single coding problem.
 * Revealed count is strictly monotonic (0 -> 1 -> 2 -> 3) and cannot be reduced by clients.
 */
@Entity
@Table(
		name = "user_problem_hint_usage",
		uniqueConstraints = @UniqueConstraint(
				name = "uq_user_problem_hint_usage",
				columnNames = {"user_id", "problem_id"}
		)
)
public class UserProblemHintUsage {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false)
	private Problem problem;

	@Column(name = "revealed_count", nullable = false)
	private Integer revealedCount = 0;

	@Column(name = "revealed_hints_json", length = 500)
	private String revealedHintsJson;

	@Column(name = "first_revealed_at")
	private Instant firstRevealedAt;

	@Column(name = "latest_revealed_at")
	private Instant latestRevealedAt;

	@Column(name = "solved_submission_id")
	private Long solvedSubmissionId;

	@Column(name = "solve_xp_awarded")
	private Integer solveXpAwarded;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at")
	private Instant updatedAt;

	public UserProblemHintUsage() {
	}

	@PrePersist
	@PreUpdate
	private void validateBounds() {
		if (revealedCount == null || revealedCount < 0 || revealedCount > 3) {
			throw new IllegalStateException("revealedCount must be between 0 and 3.");
		}
	}

	public Long getId() { return id; }
	public User getUser() { return user; }
	public void setUser(User user) { this.user = user; }
	public Problem getProblem() { return problem; }
	public void setProblem(Problem problem) { this.problem = problem; }
	public Integer getRevealedCount() { return revealedCount; }
	public void setRevealedCount(Integer revealedCount) { this.revealedCount = revealedCount; }
	public String getRevealedHintsJson() { return revealedHintsJson; }
	public void setRevealedHintsJson(String revealedHintsJson) { this.revealedHintsJson = revealedHintsJson; }
	public Instant getFirstRevealedAt() { return firstRevealedAt; }
	public void setFirstRevealedAt(Instant firstRevealedAt) { this.firstRevealedAt = firstRevealedAt; }
	public Instant getLatestRevealedAt() { return latestRevealedAt; }
	public void setLatestRevealedAt(Instant latestRevealedAt) { this.latestRevealedAt = latestRevealedAt; }
	public Long getSolvedSubmissionId() { return solvedSubmissionId; }
	public void setSolvedSubmissionId(Long solvedSubmissionId) { this.solvedSubmissionId = solvedSubmissionId; }
	public Integer getSolveXpAwarded() { return solveXpAwarded; }
	public void setSolveXpAwarded(Integer solveXpAwarded) { this.solveXpAwarded = solveXpAwarded; }
	public Instant getCreatedAt() { return createdAt; }
	public Instant getUpdatedAt() { return updatedAt; }
	public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
