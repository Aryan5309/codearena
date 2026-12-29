package com.codearena.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Authoritative backend policy for hint-based first-solve XP rewards.
 *
 * <p>Approved reward tiers:
 * <ul>
 *   <li>0 hints revealed -> 100% of original XP</li>
 *   <li>1 hint revealed  ->  90% of original XP</li>
 *   <li>2 hints revealed ->  75% of original XP</li>
 *   <li>3 hints revealed ->  50% of original XP</li>
 * </ul>
 *
 * <p><b>Integer rounding rule:</b> Floor division using exact integer arithmetic
 * {@code (originalXp * percent) / 100} (equivalent to {@link RoundingMode#FLOOR}).
 * Examples:
 * <ul>
 *   <li>20 XP: 0→20, 1→18, 2→15, 3→10</li>
 *   <li>10 XP: 0→10, 1→9, 2→7 (floor of 7.5), 3→5</li>
 * </ul>
 */
public final class HintXpRewardPolicy {

	public static final String POLICY_VERSION = "HINT_XP_V1";
	public static final int MAX_HINTS = 3;

	private HintXpRewardPolicy() {
	}

	public static int clampHintsUsed(int hintsUsed) {
		if (hintsUsed <= 0) return 0;
		return Math.min(hintsUsed, MAX_HINTS);
	}

	public static int percentForHints(int hintsUsed) {
		return switch (clampHintsUsed(hintsUsed)) {
			case 0 -> 100;
			case 1 -> 90;
			case 2 -> 75;
			default -> 50;
		};
	}

	public static BigDecimal multiplierForHints(int hintsUsed) {
		return BigDecimal.valueOf(percentForHints(hintsUsed))
				.divide(BigDecimal.valueOf(100), 2, RoundingMode.UNNECESSARY);
	}

	public static int calculateAwardedXp(int rawOriginalXp, int rawHintsUsed) {
		int originalXp = Math.max(0, rawOriginalXp);
		if (originalXp == 0) {
			return 0;
		}
		int pct = percentForHints(rawHintsUsed);
		return (int) (((long) originalXp * pct) / 100L);
	}

	public static RewardCalculation calculate(Integer rawOriginalXp, int rawHintsUsed) {
		int originalXp = Math.max(0, rawOriginalXp != null ? rawOriginalXp : 0);
		int hintsUsed = clampHintsUsed(rawHintsUsed);
		int percent = percentForHints(hintsUsed);
		BigDecimal multiplier = multiplierForHints(hintsUsed);
		int awardedXp = calculateAwardedXp(originalXp, hintsUsed);
		return new RewardCalculation(originalXp, hintsUsed, percent, multiplier, awardedXp, POLICY_VERSION);
	}

	public static String buildLedgerReason(String problemTitle, RewardCalculation calc) {
		String safeTitle = (problemTitle != null && !problemTitle.isBlank()) ? problemTitle.trim() : "problem";
		if (calc.hintsUsed() == 0) {
			return "First accepted solve for " + safeTitle + " (0 hints, 100% of " + calc.originalXp() + " XP)";
		}
		String noun = calc.hintsUsed() == 1 ? "hint" : "hints";
		return "First accepted solve with " + calc.hintsUsed() + " " + noun
				+ " (" + calc.percent() + "% of " + calc.originalXp() + " XP): " + safeTitle;
	}

	public record RewardCalculation(
			int originalXp,
			int hintsUsed,
			int percent,
			BigDecimal multiplier,
			int awardedXp,
			String policyVersion
	) {
	}
}
