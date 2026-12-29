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
 * Stores one ordered progressive hint (1 = CONCEPTUAL, 2 = APPROACH, 3 = IMPLEMENTATION)
 * for a {@link Problem}. Never stores reference solutions or hidden test case data.
 */
@Entity
@Table(
		name = "problem_hints",
		uniqueConstraints = @UniqueConstraint(
				name = "uq_problem_hint_order",
				columnNames = {"problem_id", "hint_order"}
		)
)
public class ProblemHint {

	public static final String TYPE_CONCEPTUAL = "CONCEPTUAL";
	public static final String TYPE_APPROACH = "APPROACH";
	public static final String TYPE_IMPLEMENTATION = "IMPLEMENTATION";

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false)
	private Problem problem;

	@Column(name = "hint_order", nullable = false)
	private Integer hintOrder;

	@Column(name = "hint_type", nullable = false, length = 30)
	private String hintType;

	@Column(name = "title", nullable = false, length = 120)
	private String title;

	@Column(name = "content", nullable = false, columnDefinition = "TEXT")
	private String content;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at")
	private Instant updatedAt;

	public ProblemHint() {
	}

	public static String defaultTypeForOrder(int order) {
		return switch (order) {
			case 1 -> TYPE_CONCEPTUAL;
			case 2 -> TYPE_APPROACH;
			case 3 -> TYPE_IMPLEMENTATION;
			default -> throw new IllegalArgumentException("Hint order must be 1, 2, or 3.");
		};
	}

	public Long getId() { return id; }
	public Problem getProblem() { return problem; }
	public void setProblem(Problem problem) { this.problem = problem; }
	public Integer getHintOrder() { return hintOrder; }
	public void setHintOrder(Integer hintOrder) { this.hintOrder = hintOrder; }
	public String getHintType() { return hintType; }
	public void setHintType(String hintType) { this.hintType = hintType; }
	public String getTitle() { return title; }
	public void setTitle(String title) { this.title = title; }
	public String getContent() { return content; }
	public void setContent(String content) { this.content = content; }
	public Instant getCreatedAt() { return createdAt; }
	public Instant getUpdatedAt() { return updatedAt; }
	public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
