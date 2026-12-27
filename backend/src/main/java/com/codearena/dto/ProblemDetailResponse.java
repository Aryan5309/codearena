package com.codearena.dto;

import com.codearena.entity.Difficulty;
import java.util.List;

/**
 * Complete student-facing details of a published problem and its visible sample test cases.
 */
public record ProblemDetailResponse(
		Long id,
		String slug,
		String title,
		Difficulty difficulty,
		Integer xpReward,
		String subjectSlug,
		String subjectName,
		String statement,
		String constraints,
		String inputFormat,
		String outputFormat,
		String sampleInput,
		String sampleOutput,
		List<SampleTestCaseResponse> sampleTestCases,
		String explanation
) {
	public ProblemDetailResponse(
			Long id,
			String slug,
			String title,
			Difficulty difficulty,
			Integer xpReward,
			String subjectSlug,
			String subjectName,
			String statement,
			String constraints,
			String inputFormat,
			String outputFormat,
			String sampleInput,
			String sampleOutput,
			List<SampleTestCaseResponse> sampleTestCases
	) {
		this(
				id,
				slug,
				title,
				difficulty,
				xpReward,
				subjectSlug,
				subjectName,
				statement,
				constraints,
				inputFormat,
				outputFormat,
				sampleInput,
				sampleOutput,
				sampleTestCases,
				null
		);
	}
}
