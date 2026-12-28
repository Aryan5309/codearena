package com.codearena.dto;

import com.codearena.entity.Difficulty;
import java.util.List;

/**
 * Summary representation of a published problem for subject problem-list APIs.
 * Keeps backward-compatible constructors for callers that do not supply Stage 21 metadata.
 */
public record ProblemResponse(
		Long id,
		String slug,
		String title,
		Difficulty difficulty,
		Integer xpReward,
		String subjectSlug,
		String subjectName,
		Long topicId,
		String topicSlug,
		String topicName,
		String challengeType,
		String topicLabel,
		String subtopic,
		List<String> prepCategories,
		String provenanceType,
		String provenanceLabel,
		Integer beuSemester,
		String beuSubjectCode,
		String gateTopic,
		List<String> interviewPatterns,
		String timeComplexity,
		String spaceComplexity
) {
	public ProblemResponse(
			Long id,
			String slug,
			String title,
			Difficulty difficulty,
			Integer xpReward,
			String subjectSlug,
			String subjectName
	) {
		this(id, slug, title, difficulty, xpReward, subjectSlug, subjectName,
				null, null, null, null, null, null, List.of(), null, null, null, null, null, List.of(), null, null);
	}

	public ProblemResponse(
			Long id,
			String slug,
			String title,
			Difficulty difficulty,
			Integer xpReward,
			String subjectSlug,
			String subjectName,
			Long topicId,
			String topicSlug,
			String topicName
	) {
		this(id, slug, title, difficulty, xpReward, subjectSlug, subjectName,
				topicId, topicSlug, topicName, null, null, null, List.of(), null, null, null, null, null, List.of(), null, null);
	}
}
