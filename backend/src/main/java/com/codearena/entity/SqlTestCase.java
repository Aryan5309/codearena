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
 * Trusted admin-authored dataset and expected result for a {@link SqlChallenge}.
 * Hidden rows ({@code sample = false}) and {@code seedSql}/{@code verificationQuery}
 * must never be exposed through student-facing APIs.
 */
@Entity
@Table(name = "sql_test_cases")
public class SqlTestCase {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "challenge_id", nullable = false)
	private SqlChallenge challenge;

	@Column(name = "name", length = 120)
	private String name;

	@Column(name = "seed_sql", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String seedSql;

	@Column(name = "verification_query", columnDefinition = "TEXT")
	private String verificationQuery;

	@Column(name = "expected_result_json", nullable = false, columnDefinition = "MEDIUMTEXT")
	private String expectedResultJson;

	@Column(name = "is_sample", nullable = false)
	private Boolean sample = false;

	@Column(name = "order_index", nullable = false)
	private Integer orderIndex = 0;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	public SqlTestCase() {
	}

	public Long getId() {
		return id;
	}

	public SqlChallenge getChallenge() {
		return challenge;
	}

	public void setChallenge(SqlChallenge challenge) {
		this.challenge = challenge;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getSeedSql() {
		return seedSql;
	}

	public void setSeedSql(String seedSql) {
		this.seedSql = seedSql;
	}

	public String getVerificationQuery() {
		return verificationQuery;
	}

	public void setVerificationQuery(String verificationQuery) {
		this.verificationQuery = verificationQuery;
	}

	public String getExpectedResultJson() {
		return expectedResultJson;
	}

	public void setExpectedResultJson(String expectedResultJson) {
		this.expectedResultJson = expectedResultJson;
	}

	public Boolean getSample() {
		return sample;
	}

	public void setSample(Boolean sample) {
		this.sample = sample;
	}

	public Integer getOrderIndex() {
		return orderIndex;
	}

	public void setOrderIndex(Integer orderIndex) {
		this.orderIndex = orderIndex;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
