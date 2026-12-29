package com.codearena.service;

import com.codearena.service.HintXpRewardPolicy.RewardCalculation;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class HintXpRewardPolicyTest {

	@Test
	void calculatesApprovedFourTierRewardsFor20Xp() {
		assertThat(HintXpRewardPolicy.calculate(20, 0).awardedXp()).isEqualTo(20);
		assertThat(HintXpRewardPolicy.calculate(20, 1).awardedXp()).isEqualTo(18);
		assertThat(HintXpRewardPolicy.calculate(20, 2).awardedXp()).isEqualTo(15);
		assertThat(HintXpRewardPolicy.calculate(20, 3).awardedXp()).isEqualTo(10);
	}

	@Test
	void appliesExactFloorRoundingFor10XpAndOddValues() {
		assertThat(HintXpRewardPolicy.calculate(10, 0).awardedXp()).isEqualTo(10);
		assertThat(HintXpRewardPolicy.calculate(10, 1).awardedXp()).isEqualTo(9);
		assertThat(HintXpRewardPolicy.calculate(10, 2).awardedXp()).isEqualTo(7); // floor(7.5) = 7
		assertThat(HintXpRewardPolicy.calculate(10, 3).awardedXp()).isEqualTo(5);

		assertThat(HintXpRewardPolicy.calculate(15, 1).awardedXp()).isEqualTo(13); // floor(13.5) = 13
		assertThat(HintXpRewardPolicy.calculate(15, 2).awardedXp()).isEqualTo(11); // floor(11.25) = 11
		assertThat(HintXpRewardPolicy.calculate(15, 3).awardedXp()).isEqualTo(7);  // floor(7.5) = 7

		assertThat(HintXpRewardPolicy.calculate(30, 2).awardedXp()).isEqualTo(22); // floor(22.5) = 22
	}

	@Test
	void clampsHintCountsAndHandlesZeroOrNegativeOriginalXp() {
		RewardCalculation negative = HintXpRewardPolicy.calculate(20, -4);
		assertThat(negative.hintsUsed()).isZero();
		assertThat(negative.multiplier()).isEqualByComparingTo(new BigDecimal("1.00"));
		assertThat(negative.awardedXp()).isEqualTo(20);

		RewardCalculation over = HintXpRewardPolicy.calculate(20, 99);
		assertThat(over.hintsUsed()).isEqualTo(3);
		assertThat(over.multiplier()).isEqualByComparingTo(new BigDecimal("0.50"));
		assertThat(over.awardedXp()).isEqualTo(10);

		assertThat(HintXpRewardPolicy.calculate(0, 2).awardedXp()).isZero();
		assertThat(HintXpRewardPolicy.calculate(-50, 1).awardedXp()).isZero();
		assertThat(HintXpRewardPolicy.calculate(null, 0).awardedXp()).isZero();
	}

	@Test
	void buildsReadableLedgerReason() {
		RewardCalculation zero = HintXpRewardPolicy.calculate(20, 0);
		assertThat(HintXpRewardPolicy.buildLedgerReason("Reverse a String", zero))
				.contains("0 hints")
				.contains("100%")
				.contains("Reverse a String");

		RewardCalculation one = HintXpRewardPolicy.calculate(20, 1);
		assertThat(HintXpRewardPolicy.buildLedgerReason("Reverse a String", one))
				.contains("1 hint")
				.contains("90%");

		RewardCalculation two = HintXpRewardPolicy.calculate(20, 2);
		assertThat(HintXpRewardPolicy.buildLedgerReason("Reverse a String", two))
				.contains("2 hints")
				.contains("75%");
	}
}
