package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Validated request body for creating or updating a SQL challenge via ROLE_ADMIN endpoints.
 */
public record AdminSqlChallengeRequest(
		@NotNull(message = "Subject ID is required.")
		Long subjectId,
		Long topicId,
		@NotBlank(message = "Slug is required.")
		@Size(min = 2, max = 120, message = "Slug must be between 2 and 120 characters.")
		@Pattern(regexp = "^[a-z0-9-]+$", message = "Slug must contain only lowercase letters, numbers, and hyphens.")
		String slug,
		@NotBlank(message = "Title is required.")
		@Size(min = 3, max = 180, message = "Title must be between 3 and 180 characters.")
		String title,
		@NotNull(message = "Difficulty is required.")
		Difficulty difficulty,
		@NotBlank(message = "Statement is required.")
		@Size(max = 16000, message = "Statement is too long.")
		String statement,
		@NotNull(message = "Challenge mode is required.")
		SqlChallengeMode challengeMode,
		@NotBlank(message = "Schema SQL is required.")
		@Size(max = 65535, message = "Schema SQL is too long.")
		String schemaSql,
		@Size(max = 32768, message = "Schema summary JSON is too long.")
		String schemaSummaryJson,
		@Size(max = 8000, message = "Starter query is too long.")
		String starterQuery,
		@Size(max = 16000, message = "Explanation is too long.")
		String explanation,
		Boolean orderSensitive,
		Boolean caseSensitiveColumns,
		@Min(value = 100, message = "maxExecutionMs must be at least 100.")
		@Max(value = 2000, message = "maxExecutionMs must not exceed 2000.")
		Integer maxExecutionMs,
		@Min(value = 1, message = "maxRows must be at least 1.")
		@Max(value = 500, message = "maxRows must not exceed 500.")
		Integer maxRows,
		@NotNull(message = "XP reward is required.")
		@Min(value = 0, message = "XP reward must be non-negative.")
		@Max(value = 1000, message = "XP reward must not exceed 1000.")
		Integer xpReward,
		@Min(value = 0, message = "Display order must be zero or positive.")
		Integer displayOrder
) {
}
