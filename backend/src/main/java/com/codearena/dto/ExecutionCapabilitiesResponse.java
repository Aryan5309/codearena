package com.codearena.dto;

import java.util.List;

/**
 * Non-secret runtime capability summary telling the UI which execution features and languages
 * are genuinely active right now. Never exposes URLs, keys, credentials, or internal hosts.
 */
public record ExecutionCapabilitiesResponse(
		boolean codeExecutionEnabled,
		boolean submissionQueueEnabled,
		boolean sqlExecutionEnabled,
		boolean runSupported,
		boolean submitSupported,
		List<SupportedLanguageDto> supportedLanguages,
		String unavailableReason
) {
	public record SupportedLanguageDto(
			String key,
			String label,
			String fileName,
			String extension,
			String executionMode
	) {}
}
