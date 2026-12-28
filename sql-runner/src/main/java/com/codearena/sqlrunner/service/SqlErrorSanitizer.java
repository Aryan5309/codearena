package com.codearena.sqlrunner.service;

import java.util.regex.Pattern;

/**
 * Sanitizes SQL error messages before returning them from {@code sql-runner} so internal
 * schema IDs, sandbox user IDs, JDBC URLs, hostnames, and driver traces never leak.
 */
public final class SqlErrorSanitizer {

	private static final int MAX_LENGTH = 300;
	private static final Pattern JDBC_URL = Pattern.compile("jdbc:[a-z0-9:]+//[^\\s'\"]+", Pattern.CASE_INSENSITIVE);
	private static final Pattern SANDBOX_SCHEMA = Pattern.compile("\\bsbx_[a-zA-Z0-9_-]+\\b");
	private static final Pattern SANDBOX_USER = Pattern.compile("\\bu_[a-zA-Z0-9_-]+\\b");
	private static final Pattern MYSQL_USER_HOST = Pattern.compile("'[^']*'@'[^']*'");
	private static final Pattern IPV4 = Pattern.compile("\\b\\d{1,3}(?:\\.\\d{1,3}){3}(?::\\d+)?\\b");
	private static final Pattern INTERNAL_HOST = Pattern.compile("\\bmysql-sandbox(?::\\d+)?\\b", Pattern.CASE_INSENSITIVE);
	private static final Pattern UNIX_PATH = Pattern.compile("(?<![a-zA-Z0-9:])/(?:etc|var|usr|opt|tmp|home|app)/[^\\s'\"]+");
	private static final Pattern WHITESPACE = Pattern.compile("\\s+");

	private SqlErrorSanitizer() {
	}

	public static String sanitize(String rawMessage, String fallback) {
		if (rawMessage == null || rawMessage.isBlank()) {
			return fallback;
		}
		String cleaned = JDBC_URL.matcher(rawMessage).replaceAll("[redacted-url]");
		cleaned = SANDBOX_SCHEMA.matcher(cleaned).replaceAll("[sandbox]");
		cleaned = SANDBOX_USER.matcher(cleaned).replaceAll("[sandbox-user]");
		cleaned = MYSQL_USER_HOST.matcher(cleaned).replaceAll("[redacted-user]");
		cleaned = IPV4.matcher(cleaned).replaceAll("[redacted-host]");
		cleaned = INTERNAL_HOST.matcher(cleaned).replaceAll("[redacted-host]");
		cleaned = UNIX_PATH.matcher(cleaned).replaceAll("[redacted-path]");
		cleaned = WHITESPACE.matcher(cleaned).replaceAll(" ").trim();
		if (cleaned.isEmpty()) {
			return fallback;
		}
		return cleaned.length() <= MAX_LENGTH ? cleaned : cleaned.substring(0, MAX_LENGTH);
	}
}
