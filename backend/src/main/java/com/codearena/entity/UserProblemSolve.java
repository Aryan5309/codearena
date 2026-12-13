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
import java.time.Instant;
import java.util.Objects;

/**
 * Records the first accepted solve for a (user, problem) pair to prevent duplicate XP farming.
 */
@Entity
@Table(name = "user_problem_solves")
public class UserProblemSolve {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false)
	private Problem problem;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "accepted_submission_id", nullable = false)
	private Submission acceptedSubmission;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded;

	@Column(name = "solved_at", nullable = false, insertable = false, updatable = false)
	private Instant solvedAt;

	public UserProblemSolve() {
	}

	@PrePersist
	@PreUpdate
	private void validateConsistency() {
		if (xpAwarded == null || xpAwarded < 0) {
			throw new IllegalStateException("xpAwarded must be non-negative.");
		}
		if (acceptedSubmission == null || user == null || problem == null) {
			throw new IllegalStateException("User, problem, and acceptedSubmission are required.");
		}
		if (acceptedSubmission.getVerdict() != SubmissionVerdict.ACCEPTED) {
			throw new IllegalStateException("acceptedSubmission must have ACCEPTED verdict.");
		}
		if (!Objects.equals(acceptedSubmission.getUser().getId(), user.getId())
				|| !Objects.equals(acceptedSubmission.getProblem().getId(), problem.getId())) {
			throw new IllegalStateException("acceptedSubmission must belong to the same user and problem.");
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

	public Submission getAcceptedSubmission() {
		return acceptedSubmission;
	}

	public void setAcceptedSubmission(Submission acceptedSubmission) {
		this.acceptedSubmission = acceptedSubmission;
	}

	public Integer getXpAwarded() {
		return xpAwarded;
	}

	public void setXpAwarded(Integer xpAwarded) {
		this.xpAwarded = xpAwarded;
	}

	public Instant getSolvedAt() {
		return solvedAt;
	}
}
