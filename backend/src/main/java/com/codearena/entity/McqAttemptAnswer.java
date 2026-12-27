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
 * Individual question entry and submitted answer within an {@link McqAttempt}.
 */
@Entity
@Table(name = "mcq_attempt_answers")
public class McqAttemptAnswer {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "attempt_id", nullable = false)
	private McqAttempt attempt;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "question_id", nullable = false)
	private McqQuestion question;

	@Enumerated(EnumType.STRING)
	@Column(name = "selected_option", length = 1)
	private McqOption selectedOption;

	@Column(name = "is_correct")
	private Boolean correct;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	public McqAttemptAnswer() {
	}

	public Long getId() {
		return id;
	}

	public McqAttempt getAttempt() {
		return attempt;
	}

	public void setAttempt(McqAttempt attempt) {
		this.attempt = attempt;
	}

	public McqQuestion getQuestion() {
		return question;
	}

	public void setQuestion(McqQuestion question) {
		this.question = question;
	}

	public McqOption getSelectedOption() {
		return selectedOption;
	}

	public void setSelectedOption(McqOption selectedOption) {
		this.selectedOption = selectedOption;
	}

	public Boolean getCorrect() {
		return correct;
	}

	public void setCorrect(Boolean correct) {
		this.correct = correct;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
