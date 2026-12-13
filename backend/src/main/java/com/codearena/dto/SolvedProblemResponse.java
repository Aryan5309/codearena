package com.codearena.dto;

import com.codearena.entity.Difficulty;
import java.time.Instant;

/**
 * Distinct solved problem summary from user_problem_solves for the authenticated student.
 */
public record SolvedProblemResponse(
		String problemSlug,
		String problemTitle,
		String subjectSlug,
		String subjectName,
		Difficulty difficulty,
		String language,
		Integer xpAwarded,
		Instant solvedAt
) {
}
