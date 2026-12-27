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
import java.time.Instant;

/**
 * Records the first correct solve of an MCQ question per student to enforce exactly-once XP.
 */
@Entity
@Table(name = "user_mcq_solves")
public class UserMcqSolve {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "question_id", nullable = false)
	private McqQuestion question;

	@Column(name = "xp_awarded", nullable = false)
	private Integer xpAwarded;

	@Column(name = "solved_at", nullable = false)
	private Instant solvedAt = Instant.now();

	public UserMcqSolve() {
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

	public McqQuestion getQuestion() {
		return question;
	}

	public void setQuestion(McqQuestion question) {
		this.question = question;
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
