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
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Immutable XP transaction ledger entry backing auditable student XP history and idempotency.
 * Unique constraint {@code (user_id, source_type, source_ref_id)} guarantees each solve/event
 * awards XP at most once.
 */
@Entity
@Table(
		name = "xp_transactions",
		uniqueConstraints = @UniqueConstraint(
				name = "uq_xp_tx_idempotent",
				columnNames = {"user_id", "source_type", "source_ref_id"}
		)
)
public class XpTransaction {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "subject_id")
	private Subject subject;

	@Column(name = "activity_type", nullable = false, length = 40)
	private String activityType;

	@Column(name = "source_type", nullable = false, length = 40)
	private String sourceType;

	@Column(name = "source_ref_id", nullable = false)
	private Long sourceRefId;

	@Column(name = "related_entity_type", length = 40)
	private String relatedEntityType;

	@Column(name = "related_entity_id")
	private Long relatedEntityId;

	@Column(name = "related_code", length = 140)
	private String relatedCode;

	@Column(name = "related_title", length = 200)
	private String relatedTitle;

	@Column(name = "xp_amount", nullable = false)
	private Integer xpAmount;

	@Column(name = "original_xp")
	private Integer originalXp;

	@Column(name = "hints_used")
	private Integer hintsUsed;

	@Column(name = "xp_multiplier", precision = 5, scale = 2)
	private BigDecimal xpMultiplier;

	@Column(name = "reward_policy_version", length = 30)
	private String rewardPolicyVersion;

	@Column(name = "reason", nullable = false, length = 255)
	private String reason;

	@Column(name = "origin", nullable = false, length = 30)
	private String origin = "LIVE_LEDGER";

	@Column(name = "created_at", nullable = false)
	private Instant createdAt = Instant.now();

	public XpTransaction() {
	}

	public Long getId() { return id; }
	public User getUser() { return user; }
	public void setUser(User user) { this.user = user; }
	public Subject getSubject() { return subject; }
	public void setSubject(Subject subject) { this.subject = subject; }
	public String getActivityType() { return activityType; }
	public void setActivityType(String activityType) { this.activityType = activityType; }
	public String getSourceType() { return sourceType; }
	public void setSourceType(String sourceType) { this.sourceType = sourceType; }
	public Long getSourceRefId() { return sourceRefId; }
	public void setSourceRefId(Long sourceRefId) { this.sourceRefId = sourceRefId; }
	public String getRelatedEntityType() { return relatedEntityType; }
	public void setRelatedEntityType(String relatedEntityType) { this.relatedEntityType = relatedEntityType; }
	public Long getRelatedEntityId() { return relatedEntityId; }
	public void setRelatedEntityId(Long relatedEntityId) { this.relatedEntityId = relatedEntityId; }
	public String getRelatedCode() { return relatedCode; }
	public void setRelatedCode(String relatedCode) { this.relatedCode = relatedCode; }
	public String getRelatedTitle() { return relatedTitle; }
	public void setRelatedTitle(String relatedTitle) { this.relatedTitle = relatedTitle; }
	public Integer getXpAmount() { return xpAmount; }
	public void setXpAmount(Integer xpAmount) { this.xpAmount = xpAmount; }
	public Integer getOriginalXp() { return originalXp; }
	public void setOriginalXp(Integer originalXp) { this.originalXp = originalXp; }
	public Integer getHintsUsed() { return hintsUsed; }
	public void setHintsUsed(Integer hintsUsed) { this.hintsUsed = hintsUsed; }
	public BigDecimal getXpMultiplier() { return xpMultiplier; }
	public void setXpMultiplier(BigDecimal xpMultiplier) { this.xpMultiplier = xpMultiplier; }
	public String getRewardPolicyVersion() { return rewardPolicyVersion; }
	public void setRewardPolicyVersion(String rewardPolicyVersion) { this.rewardPolicyVersion = rewardPolicyVersion; }
	public String getReason() { return reason; }
	public void setReason(String reason) { this.reason = reason; }
	public String getOrigin() { return origin; }
	public void setOrigin(String origin) { this.origin = origin; }
	public Instant getCreatedAt() { return createdAt; }
	public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
