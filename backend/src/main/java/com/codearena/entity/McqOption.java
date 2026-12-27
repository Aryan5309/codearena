package com.codearena.entity;

import java.util.Locale;

/**
 * Valid answer choice for a four-option MCQ question.
 */
public enum McqOption {
	A, B, C, D;

	public static McqOption fromInput(String raw) {
		if (raw == null || raw.isBlank()) {
			throw new IllegalArgumentException("Selected option is required. Must be A, B, C, or D.");
		}
		String normalized = raw.trim().toUpperCase(Locale.ROOT);
		return switch (normalized) {
			case "A" -> A;
			case "B" -> B;
			case "C" -> C;
			case "D" -> D;
			default -> throw new IllegalArgumentException("Invalid option '" + raw.trim() + "'. Must be A, B, C, or D.");
		};
	}
}
