package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * First-correct-solve XP record for a student and {@link SqlChallenge}.
 * Prevents duplicate XP awards across repeated or concurrent accepted submissions.
 */
@Entity
@Table(
		name = "user_sql_solves",
		uniqueConstraints = @UniqueConstraint(
				name = "uq_user_sql_solve",
				columnNames = {"user_id", "challenge_id"}
		)
)
public class UserSqlSolve {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "challenge_id", nullable = false)
	private SqlChallenge challenge;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "accepted_submission_id", nullable = false)
	private SqlSubmission acceptedSubmission;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded = 0;

	@Column(name = "solved_at", nullable = false)
	private Instant solvedAt = Instant.now();

	public UserSqlSolve() {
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

	public SqlSubmission getAcceptedSubmission() {
		return acceptedSubmission;
	}

	public void setAcceptedSubmission(SqlSubmission acceptedSubmission) {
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

	public void setSolvedAt(Instant solvedAt) {
		this.solvedAt = solvedAt;
	}
}
