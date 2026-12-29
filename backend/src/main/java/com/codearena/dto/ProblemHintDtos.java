package com.codearena.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Student-facing DTOs for progressive problem hints.
 * Unrevealed hints strictly omit {@code hintId}, {@code title}, and {@code content}.
 */
public final class ProblemHintDtos {

	private ProblemHintDtos() {
	}

	public record ProblemHintItemResponse(
			Long hintId,
			int hintOrder,
			String hintType,
			String title,
			String content,
			boolean unlocked,
			boolean canUnlock,
			Instant revealedAt,
			BigDecimal xpMultiplierIfUnlocked,
			int xpIfUnlocked
	) {
	}

	public record ProblemHintsStatusResponse(
			String problemSlug,
			int totalHints,
			int revealedCount,
			boolean alreadySolved,
			Integer solvedXpAwarded,
			int originalXp,
			Integer nextUnlockHintOrder,
			BigDecimal currentMultiplier,
			int currentPercent,
			int currentPotentialXp,
			String rewardPolicyVersion,
			Instant firstRevealedAt,
			Instant latestRevealedAt,
			List<ProblemHintItemResponse> hints
	) {
	}
}
