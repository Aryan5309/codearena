package com.codearena.service.execution;

import com.codearena.config.Judge0Properties;
import com.codearena.exception.ExecutionUnavailableException;
import java.util.Objects;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Deterministic mocked {@link CodeExecutionEngine} active when {@code judge0.enabled=false}.
 * In runtime mode it never pretends to execute arbitrary source code or fake ACCEPTED verdicts;
 * instead it reports execution as unavailable (HTTP 503) until a real Judge0 engine is enabled.
 */
@Component
@ConditionalOnProperty(prefix = "judge0", name = "enabled", havingValue = "false", matchIfMissing = true)
public class MockCodeExecutionEngine implements CodeExecutionEngine {

	private final Judge0Properties properties;
	private final Function<ExecutionRequest, ExecutionResult> testHandler;

	@Autowired
	public MockCodeExecutionEngine(Judge0Properties properties) {
		this.properties = Objects.requireNonNull(properties, "Judge0Properties must not be null.");
		this.testHandler = null;
	}

	private MockCodeExecutionEngine(
			Judge0Properties properties,
			Function<ExecutionRequest, ExecutionResult> testHandler
	) {
		this.properties = Objects.requireNonNull(properties, "Judge0Properties must not be null.");
		this.testHandler = Objects.requireNonNull(testHandler, "testHandler must not be null.");
	}

	/**
	 * Creates a deterministic test-configured mock engine for automated tests without external calls.
	 */
	public static MockCodeExecutionEngine withHandler(
			Judge0Properties properties,
			Function<ExecutionRequest, ExecutionResult> handler
	) {
		return new MockCodeExecutionEngine(properties, handler);
	}

	@Override
	public ExecutionResult execute(ExecutionRequest request) {
		if (testHandler != null) {
			return testHandler.apply(request);
		}

		if (!properties.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Code execution is currently unavailable in mock mode (Judge0 execution is disabled)."
			);
		}

		throw new ExecutionUnavailableException(
				"Code execution is currently unavailable: live Judge0 integration is not configured yet."
		);
	}
}
