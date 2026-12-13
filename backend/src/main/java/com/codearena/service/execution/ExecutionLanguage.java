package com.codearena.service.execution;

import java.util.Locale;

/**
 * Supported programming languages for CodeArena execution.
 * Actual Judge0 language IDs are discovered dynamically from the configured Judge0 instance.
 */
public enum ExecutionLanguage {

	JAVA("java", "Java"),
	C("c", "C"),
	CPP("cpp", "C++"),
	PYTHON("python", "Python"),
	JAVASCRIPT("javascript", "JavaScript");

	private final String key;
	private final String displayName;

	ExecutionLanguage(String key, String displayName) {
		this.key = key;
		this.displayName = displayName;
	}

	public String getKey() {
		return key;
	}

	public String getDisplayName() {
		return displayName;
	}

	/**
	 * Parses a user-supplied language identifier or label into a supported {@link ExecutionLanguage}.
	 */
	public static ExecutionLanguage fromInput(String rawLanguage) {
		if (rawLanguage == null || rawLanguage.isBlank()) {
			throw new IllegalArgumentException(
					"Language is required. Supported languages: Java, C, C++, Python, JavaScript."
			);
		}

		String normalized = rawLanguage.trim().toLowerCase(Locale.ROOT);
		return switch (normalized) {
			case "java", "java 21", "java21" -> JAVA;
			case "c" -> C;
			case "cpp", "c++" -> CPP;
			case "python", "python3", "python 3" -> PYTHON;
			case "javascript", "js", "node", "nodejs" -> JAVASCRIPT;
			default -> throw new IllegalArgumentException(
					"Unsupported language '" + rawLanguage.trim()
							+ "'. Supported languages: Java, C, C++, Python, JavaScript."
			);
		};
	}
}
