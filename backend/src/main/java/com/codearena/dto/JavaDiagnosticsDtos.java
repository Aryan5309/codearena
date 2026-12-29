package com.codearena.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Non-secret DTOs for static compiler diagnostics (analysis only; zero code execution).
 */
public final class JavaDiagnosticsDtos {

	public static final int MAX_SOURCE_CHARS = 65_536;

	private JavaDiagnosticsDtos() {
	}

	public record DiagnosticsCapabilitiesResponse(
			boolean javaCompilerAvailable,
			String javaCompilerEngine,
			String javaCompilerVersion,
			int maxSourceChars,
			String notice
	) {}

	public record JavaDiagnosticRequest(
			@NotNull(message = "sourceCode is required.")
			@Size(max = MAX_SOURCE_CHARS, message = "sourceCode exceeds the 65,536-character diagnostic limit.")
			String sourceCode,
			@Size(max = 80, message = "fileName is too long.")
			String fileName,
			@Size(max = 80, message = "requiredClass is too long.")
			String requiredClass
	) {}

	public record JavaDiagnosticItem(
			String severity,
			String errorType,
			int line,
			int column,
			int endLine,
			int endColumn,
			String code,
			String message
	) {}

	public record JavaDiagnosticResponse(
			boolean available,
			String engine,
			String fileName,
			boolean truncated,
			long durationMs,
			String notice,
			List<JavaDiagnosticItem> diagnostics
	) {}
}
