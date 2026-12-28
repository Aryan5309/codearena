package com.codearena.controller;

import com.codearena.config.Judge0Properties;
import com.codearena.config.SqlRunnerProperties;
import com.codearena.config.SubmissionQueueProperties;
import com.codearena.dto.ExecutionCapabilitiesResponse;
import com.codearena.dto.ExecutionCapabilitiesResponse.SupportedLanguageDto;
import com.codearena.service.execution.ExecutionLanguage;
import java.util.Arrays;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only endpoint advertising real backend execution availability.
 * Exposes only non-secret feature booleans and supported language definitions.
 */
@RestController
@RequestMapping("/api/execution")
public class ExecutionCapabilitiesController {

	private final Judge0Properties judge0Properties;
	private final SubmissionQueueProperties submissionQueueProperties;
	private final SqlRunnerProperties sqlRunnerProperties;

	public ExecutionCapabilitiesController(
			Judge0Properties judge0Properties,
			SubmissionQueueProperties submissionQueueProperties,
			SqlRunnerProperties sqlRunnerProperties
	) {
		this.judge0Properties = judge0Properties;
		this.submissionQueueProperties = submissionQueueProperties;
		this.sqlRunnerProperties = sqlRunnerProperties;
	}

	@GetMapping("/capabilities")
	public ResponseEntity<ExecutionCapabilitiesResponse> getCapabilities() {
		boolean codeEnabled = judge0Properties.isEnabled();
		boolean queueEnabled = submissionQueueProperties.isWorkerEnabled();
		boolean sqlEnabled = sqlRunnerProperties.isEnabled();
		boolean runSupported = codeEnabled;
		boolean submitSupported = codeEnabled && queueEnabled;

		List<SupportedLanguageDto> languages = Arrays.stream(ExecutionLanguage.values())
				.map(lang -> new SupportedLanguageDto(
						lang.getKey(),
						labelFor(lang),
						fileNameFor(lang),
						extensionFor(lang),
						"STDIN_STDOUT"
				))
				.toList();

		String unavailableReason = null;
		if (!runSupported && !submitSupported) {
			unavailableReason = "Remote code execution is currently disabled in this environment. You can still write, inspect starter templates, and save drafts locally.";
		} else if (!submitSupported) {
			unavailableReason = "Sample runs are enabled, but the graded submission queue worker is currently paused.";
		}

		return ResponseEntity.ok(new ExecutionCapabilitiesResponse(
				codeEnabled,
				queueEnabled,
				sqlEnabled,
				runSupported,
				submitSupported,
				languages,
				unavailableReason
		));
	}

	private static String labelFor(ExecutionLanguage lang) {
		return switch (lang) {
			case JAVA -> "Java 21";
			case C -> "C";
			case CPP -> "C++";
			case PYTHON -> "Python 3";
			case JAVASCRIPT -> "JavaScript (Node.js)";
		};
	}

	private static String fileNameFor(ExecutionLanguage lang) {
		return switch (lang) {
			case JAVA -> "Main.java";
			case C -> "main.c";
			case CPP -> "main.cpp";
			case PYTHON -> "solution.py";
			case JAVASCRIPT -> "solution.js";
		};
	}

	private static String extensionFor(ExecutionLanguage lang) {
		return switch (lang) {
			case JAVA -> ".java";
			case C -> ".c";
			case CPP -> ".cpp";
			case PYTHON -> ".py";
			case JAVASCRIPT -> ".js";
		};
	}
}
