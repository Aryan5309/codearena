package com.codearena.service;

import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.entity.XpTransaction;
import com.codearena.repository.XpTransactionRepository;
import java.math.BigDecimal;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records immutable XP ledger transactions atomically alongside XP balance mutations.
 * Guards against duplicate ledger entries for the same {@code (userId, sourceType, sourceRefId)}.
 */
@Service
public class XpLedgerService {

	public static final String SOURCE_PROBLEM_SOLVE = "PROBLEM_SOLVE";
	public static final String SOURCE_MCQ_SOLVE = "MCQ_SOLVE";
	public static final String SOURCE_SQL_SOLVE = "SQL_SOLVE";

	public static final String ACTIVITY_CODING_SOLVE = "CODING_SOLVE";
	public static final String ACTIVITY_MCQ_PRACTICE_SOLVE = "MCQ_PRACTICE_SOLVE";
	public static final String ACTIVITY_MCQ_QUIZ_SOLVE = "MCQ_QUIZ_SOLVE";
	public static final String ACTIVITY_SQL_SOLVE = "SQL_SOLVE";

	private final XpTransactionRepository xpTransactionRepository;

	@Autowired
	public XpLedgerService(XpTransactionRepository xpTransactionRepository) {
		this.xpTransactionRepository = xpTransactionRepository;
	}

	/**
	 * Writes a ledger row inside the caller's active transaction so XP balance and ledger commit
	 * or roll back together atomically. Returns {@code true} when a new row was inserted, or
	 * {@code false} when skipped (zero XP or already recorded).
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public boolean recordSolveXp(
			User user,
			Subject subject,
			String activityType,
			String sourceType,
			Long sourceRefId,
			String relatedEntityType,
			Long relatedEntityId,
			String relatedCode,
			String relatedTitle,
			int xpAmount,
			String reason,
			Instant occurredAt
	) {
		return recordSolveXp(
				user,
				subject,
				activityType,
				sourceType,
				sourceRefId,
				relatedEntityType,
				relatedEntityId,
				relatedCode,
				relatedTitle,
				xpAmount,
				null,
				null,
				null,
				null,
				reason,
				occurredAt
		);
	}

	/**
	 * Records an XP ledger row including optional hint-based reward metadata inside the caller's
	 * active transaction so XP balance and ledger commit or roll back atomically.
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public boolean recordSolveXp(
			User user,
			Subject subject,
			String activityType,
			String sourceType,
			Long sourceRefId,
			String relatedEntityType,
			Long relatedEntityId,
			String relatedCode,
			String relatedTitle,
			int xpAmount,
			Integer originalXp,
			Integer hintsUsed,
			BigDecimal xpMultiplier,
			String rewardPolicyVersion,
			String reason,
			Instant occurredAt
	) {
		if (xpAmount <= 0 || user == null || user.getId() == null || sourceRefId == null) {
			return false;
		}
		if (xpTransactionRepository.existsByUserIdAndSourceTypeAndSourceRefId(
				user.getId(), sourceType, sourceRefId)) {
			return false;
		}

		XpTransaction tx = new XpTransaction();
		tx.setUser(user);
		tx.setSubject(subject);
		tx.setActivityType(activityType);
		tx.setSourceType(sourceType);
		tx.setSourceRefId(sourceRefId);
		tx.setRelatedEntityType(relatedEntityType);
		tx.setRelatedEntityId(relatedEntityId);
		tx.setRelatedCode(truncate(relatedCode, 140));
		tx.setRelatedTitle(truncate(relatedTitle, 200));
		tx.setXpAmount(xpAmount);
		tx.setOriginalXp(originalXp);
		tx.setHintsUsed(hintsUsed);
		tx.setXpMultiplier(xpMultiplier);
		tx.setRewardPolicyVersion(truncate(rewardPolicyVersion, 30));
		tx.setReason(truncate(reason, 255));
		tx.setOrigin("LIVE_LEDGER");
		tx.setCreatedAt(occurredAt != null ? occurredAt : Instant.now());
		xpTransactionRepository.saveAndFlush(tx);
		return true;
	}

	private String truncate(String value, int maxLen) {
		if (value == null) return null;
		String trimmed = value.trim();
		if (trimmed.isEmpty()) return null;
		return trimmed.length() <= maxLen ? trimmed : trimmed.substring(0, maxLen);
	}
}
