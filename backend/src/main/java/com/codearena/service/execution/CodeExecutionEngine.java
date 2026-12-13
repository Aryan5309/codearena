package com.codearena.service.execution;

/**
 * Abstraction for sandboxed code execution engines (mocked in Stage 2A, Judge0 CE in Stage 2B).
 */
public interface CodeExecutionEngine {

	ExecutionResult execute(ExecutionRequest request);
}
