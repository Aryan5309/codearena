package com.codearena.service.execution;

/**
 * Abstraction for sandboxed code execution engines (mocked in tests, Judge0 CE in live mode).
 */
public interface CodeExecutionEngine {

	ExecutionResult execute(ExecutionRequest request);

	/**
	 * Executes the request while invoking {@code beforeSubmissionPost} immediately before each
	 * actual outbound provider submission request (never for status polling GET requests).
	 * Implementations that short-circuit on compilation errors naturally skip unused permits.
	 */
	default ExecutionResult execute(ExecutionRequest request, Runnable beforeSubmissionPost) {
		return execute(request);
	}
}
