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
 * Represents a DBMS SQL challenge linked to a Subject and optional Topic.
 * Stored separately from stdin/stdout coding problems and MCQs.
 */
@Entity
@Table(name = "sql_challenges")
public class SqlChallenge {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "subject_id", nullable = false)
	private Subject subject;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "topic_id")
	private Topic topic;

	@Column(name = "slug", nullable = false, unique = true, length = 120)
	private String slug;

	@Column(name = "title", nullable = false, length = 180)
	private String title;

	@Enumerated(EnumType.STRING)
	@Column(name = "difficulty", nullable = false, length = 20)
	private Difficulty difficulty;

	@Column(name = "statement", nullable = false, columnDefinition = "TEXT")
	private String statement;

	@Enumerated(EnumType.STRING)
	@Column(name = "challenge_mode", nullable = false, length = 20)
	private SqlChallengeMode challengeMode = SqlChallengeMode.QUERY;

	@Column(name = "schema_sql", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String schemaSql;

	@Column(name = "schema_summary_json", columnDefinition = "TEXT")
	private String schemaSummaryJson;

	@Column(name = "starter_query", columnDefinition = "TEXT")
	private String starterQuery;

	@Column(name = "explanation", columnDefinition = "TEXT")
	private String explanation;

	@Column(name = "order_sensitive", nullable = false)
	private Boolean orderSensitive = false;

	@Column(name = "case_sensitive_columns", nullable = false)
	private Boolean caseSensitiveColumns = false;

	@Column(name = "max_execution_ms", nullable = false)
	private Integer maxExecutionMs = 2000;

	@Column(name = "max_rows", nullable = false)
	private Integer maxRows = 500;

	@Column(name = "xp_reward", nullable = false)
	private Integer xpReward = 15;

	@Column(name = "display_order", nullable = false)
	private Integer displayOrder = 0;

	@Column(name = "is_published", nullable = false)
	private Boolean published = false;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at")
	private Instant updatedAt;

	public SqlChallenge() {
	}

	public Long getId() {
		return id;
	}

	public Subject getSubject() {
		return subject;
	}

	public void setSubject(Subject subject) {
		this.subject = subject;
	}

	public Topic getTopic() {
		return topic;
	}

	public void setTopic(Topic topic) {
		this.topic = topic;
	}

	public String getSlug() {
		return slug;
	}

	public void setSlug(String slug) {
		this.slug = slug;
	}

	public String getTitle() {
		return title;
	}

	public void setTitle(String title) {
		this.title = title;
	}

	public Difficulty getDifficulty() {
		return difficulty;
	}

	public void setDifficulty(Difficulty difficulty) {
		this.difficulty = difficulty;
	}

	public String getStatement() {
		return statement;
	}

	public void setStatement(String statement) {
		this.statement = statement;
	}

	public SqlChallengeMode getChallengeMode() {
		return challengeMode;
	}

	public void setChallengeMode(SqlChallengeMode challengeMode) {
		this.challengeMode = challengeMode;
	}

	public String getSchemaSql() {
		return schemaSql;
	}

	public void setSchemaSql(String schemaSql) {
		this.schemaSql = schemaSql;
	}

	public String getSchemaSummaryJson() {
		return schemaSummaryJson;
	}

	public void setSchemaSummaryJson(String schemaSummaryJson) {
		this.schemaSummaryJson = schemaSummaryJson;
	}

	public String getStarterQuery() {
		return starterQuery;
	}

	public void setStarterQuery(String starterQuery) {
		this.starterQuery = starterQuery;
	}

	public String getExplanation() {
		return explanation;
	}

	public void setExplanation(String explanation) {
		this.explanation = explanation;
	}

	public Boolean getOrderSensitive() {
		return orderSensitive;
	}

	public void setOrderSensitive(Boolean orderSensitive) {
		this.orderSensitive = orderSensitive;
	}

	public Boolean getCaseSensitiveColumns() {
		return caseSensitiveColumns;
	}

	public void setCaseSensitiveColumns(Boolean caseSensitiveColumns) {
		this.caseSensitiveColumns = caseSensitiveColumns;
	}

	public Integer getMaxExecutionMs() {
		return maxExecutionMs;
	}

	public void setMaxExecutionMs(Integer maxExecutionMs) {
		this.maxExecutionMs = maxExecutionMs;
	}

	public Integer getMaxRows() {
		return maxRows;
	}

	public void setMaxRows(Integer maxRows) {
		this.maxRows = maxRows;
	}

	public Integer getXpReward() {
		return xpReward;
	}

	public void setXpReward(Integer xpReward) {
		this.xpReward = xpReward;
	}

	public Integer getDisplayOrder() {
		return displayOrder;
	}

	public void setDisplayOrder(Integer displayOrder) {
		this.displayOrder = displayOrder;
	}

	public Boolean getPublished() {
		return published;
	}

	public void setPublished(Boolean published) {
		this.published = published;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public void setUpdatedAt(Instant updatedAt) {
		this.updatedAt = updatedAt;
	}
}
