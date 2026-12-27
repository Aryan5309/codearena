package com.codearena.service.execution;

import com.codearena.config.Judge0Properties;
import com.codearena.entity.TestCase;
import com.codearena.exception.ExecutionUnavailableException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Validates execution requests (supported languages and 64 KB size cap) and delegates
 * sandbox execution to the configured {@link CodeExecutionEngine}.
 */
@Service
public class CodeExecutionService {

	private static final Logger log = LoggerFactory.getLogger(CodeExecutionService.class);
	private static final int MAX_DIAGNOSTIC_LENGTH = 2000;

	private final CodeExecutionEngine executionEngine;
	private final Judge0Properties judge0Properties;

	public CodeExecutionService(CodeExecutionEngine executionEngine, Judge0Properties judge0Properties) {
		this.executionEngine = executionEngine;
		this.judge0Properties = judge0Properties;
	}

	public ExecutionLanguage validateAndParseLanguage(String rawLanguage) {
		return ExecutionLanguage.fromInput(rawLanguage);
	}

	public void validateSourceCode(String sourceCode) {
		if (sourceCode == null || sourceCode.isBlank()) {
			throw new IllegalArgumentException("Source code must not be blank.");
		}
		int maxBytes = judge0Properties.getMaxSourceCodeBytes();
		int actualBytes = sourceCode.getBytes(StandardCharsets.UTF_8).length;
		if (actualBytes > maxBytes) {
			throw new IllegalArgumentException(
					"Source code exceeds maximum allowed size of " + maxBytes + " bytes."
			);
		}
	}

	public ExecutionResult execute(
			String problemSlug,
			ExecutionLanguage language,
			String sourceCode,
			List<TestCase> testCases
	) {
		return execute(problemSlug, language, sourceCode, testCases, null);
	}

	public ExecutionResult execute(
			String problemSlug,
			ExecutionLanguage language,
			String sourceCode,
			List<TestCase> testCases,
			Runnable beforeSubmissionPost
	) {
		validateSourceCode(sourceCode);
		if (testCases == null || testCases.isEmpty()) {
			throw new ExecutionUnavailableException("No test cases are configured for this problem.");
		}

		List<ExecutionTestCase> executionTestCases = testCases.stream()
				.map(tc -> new ExecutionTestCase(
						tc.getId(),
						tc.getOrderIndex(),
						Boolean.TRUE.equals(tc.getSample()),
						tc.getInputData(),
						tc.getExpectedOutput()
				))
				.toList();

		ExecutionRequest request = new ExecutionRequest(
				language,
				sourceCode,
				executionTestCases,
				judge0Properties.getCpuTimeLimitSeconds(),
				judge0Properties.getWallTimeLimitSeconds(),
				judge0Properties.getMemoryLimitKb()
		);

		log.debug(
				"Dispatching code execution: problemSlug={}, language={}, testCaseCount={}",
				problemSlug,
				language.getKey(),
				executionTestCases.size()
		);

		ExecutionResult result = beforeSubmissionPost != null
				? executionEngine.execute(request, beforeSubmissionPost)
				: executionEngine.execute(request);
		if (result == null || result.overallVerdict() == null) {
			throw new ExecutionUnavailableException("Code execution engine returned an incomplete result.");
		}

		log.debug(
				"Completed code execution: problemSlug={}, language={}, verdict={}",
				problemSlug,
				language.getKey(),
				result.overallVerdict()
		);

		return result;
	}

	public String sanitizeDiagnostic(String text) {
		if (text == null || text.isBlank()) {
			return null;
		}
		String trimmed = text.trim();
		if (trimmed.length() <= MAX_DIAGNOSTIC_LENGTH) {
			return trimmed;
		}
		return trimmed.substring(0, MAX_DIAGNOSTIC_LENGTH) + "... [truncated]";
	}
}
