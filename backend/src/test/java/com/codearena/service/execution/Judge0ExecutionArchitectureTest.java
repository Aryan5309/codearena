package com.codearena.service.execution;

import com.codearena.config.Judge0Properties;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.exception.ExecutionUnavailableException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class Judge0ExecutionArchitectureTest {

	@Test
	void supportsAllFiveRequiredLanguagesAndRejectsUnsupported() {
		assertThat(ExecutionLanguage.fromInput("java")).isEqualTo(ExecutionLanguage.JAVA);
		assertThat(ExecutionLanguage.fromInput("Java 21")).isEqualTo(ExecutionLanguage.JAVA);
		assertThat(ExecutionLanguage.fromInput("c")).isEqualTo(ExecutionLanguage.C);
		assertThat(ExecutionLanguage.fromInput("C++")).isEqualTo(ExecutionLanguage.CPP);
		assertThat(ExecutionLanguage.fromInput("cpp")).isEqualTo(ExecutionLanguage.CPP);
		assertThat(ExecutionLanguage.fromInput("Python")).isEqualTo(ExecutionLanguage.PYTHON);
		assertThat(ExecutionLanguage.fromInput("python3")).isEqualTo(ExecutionLanguage.PYTHON);
		assertThat(ExecutionLanguage.fromInput("JavaScript")).isEqualTo(ExecutionLanguage.JAVASCRIPT);
		assertThat(ExecutionLanguage.fromInput("js")).isEqualTo(ExecutionLanguage.JAVASCRIPT);

		assertThatThrownBy(() -> ExecutionLanguage.fromInput("ruby"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Unsupported language");
		assertThatThrownBy(() -> ExecutionLanguage.fromInput("  "))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void validatesBlankAnd64KbSourceCodeLimit() {
		Judge0Properties properties = new Judge0Properties();
		MockCodeExecutionEngine engine = new MockCodeExecutionEngine(properties);
		CodeExecutionService service = new CodeExecutionService(engine, properties);

		assertThatThrownBy(() -> service.validateSourceCode(""))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("must not be blank");

		String exactLimit = "a".repeat(65536);
		service.validateSourceCode(exactLimit);

		String overLimit = "a".repeat(65537);
		assertThatThrownBy(() -> service.validateSourceCode(overLimit))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("65536");

		// Multi-byte UTF-8 characters must be measured in bytes, not char length.
		String multiByteOverLimit = "é".repeat(32769);
		assertThat(multiByteOverLimit.getBytes(StandardCharsets.UTF_8).length).isGreaterThan(65536);
		assertThatThrownBy(() -> service.validateSourceCode(multiByteOverLimit))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("65536");
	}

	@Test
	void mockEngineIsDisabledByDefaultAndNeverFakesAcceptedResult() {
		Judge0Properties properties = new Judge0Properties();
		assertThat(properties.isEnabled()).isFalse();

		MockCodeExecutionEngine engine = new MockCodeExecutionEngine(properties);
		CodeExecutionService service = new CodeExecutionService(engine, properties);
		TestCase sample = buildTestCase(1L, 1, true, "1 2", "3");

		assertThatThrownBy(() -> service.execute("two-sum", ExecutionLanguage.JAVA, "class Main {}", List.of(sample)))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("unavailable");

		// Even if enabled flag is toggled without a real Judge0 implementation, Stage 2A mock never fakes pass.
		properties.setEnabled(true);
		assertThatThrownBy(() -> service.execute("two-sum", ExecutionLanguage.PYTHON, "print(3)", List.of(sample)))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("unavailable");
	}

	@Test
	void mockEngineSupportsDeterministicTestConfiguration() {
		Judge0Properties properties = new Judge0Properties();
		MockCodeExecutionEngine testEngine = MockCodeExecutionEngine.withHandler(properties, request ->
				new ExecutionResult(
						SubmissionVerdict.WRONG_ANSWER,
						18,
						1024,
						null,
						null,
						request.testCases().stream()
								.map(tc -> new TestCaseExecutionResult(
										tc.testCaseId(),
										tc.orderIndex(),
										tc.sample(),
										SubmissionVerdict.WRONG_ANSWER,
										"wrong",
										null,
										18,
										1024
								))
								.toList()
				)
		);

		CodeExecutionService service = new CodeExecutionService(testEngine, properties);
		TestCase sample = buildTestCase(1L, 1, true, "1 2", "3");

		ExecutionResult result = service.execute("two-sum", ExecutionLanguage.CPP, "int main(){}", List.of(sample));
		assertThat(result.overallVerdict()).isEqualTo(SubmissionVerdict.WRONG_ANSWER);
		assertThat(result.testCaseResults()).hasSize(1);
	}

	@Test
	void judge0StatusMapperMapsAllVerdictsAndInfrastructureFailures() {
		assertThat(Judge0StatusMapper.mapStatusId(3)).isEqualTo(SubmissionVerdict.ACCEPTED);
		assertThat(Judge0StatusMapper.mapStatusId(4)).isEqualTo(SubmissionVerdict.WRONG_ANSWER);
		assertThat(Judge0StatusMapper.mapStatusId(5)).isEqualTo(SubmissionVerdict.TIME_LIMIT_EXCEEDED);
		assertThat(Judge0StatusMapper.mapStatusId(6)).isEqualTo(SubmissionVerdict.COMPILATION_ERROR);
		for (int status = 7; status <= 12; status++) {
			assertThat(Judge0StatusMapper.mapStatusId(status)).isEqualTo(SubmissionVerdict.RUNTIME_ERROR);
		}

		for (Integer infraStatus : new Integer[] {null, 1, 2, 13, 14, 99}) {
			assertThatThrownBy(() -> Judge0StatusMapper.mapStatusId(infraStatus))
					.isInstanceOf(ExecutionUnavailableException.class);
		}

		assertThat(Judge0StatusMapper.mapHttpFailure(429))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("rate-limited");
		assertThat(Judge0StatusMapper.mapHttpFailure(503))
				.isInstanceOf(ExecutionUnavailableException.class);
	}

	private TestCase buildTestCase(Long id, int orderIndex, boolean sample, String input, String expected) {
		TestCase tc = new TestCase();
		ReflectionTestUtils.setField(tc, "id", id);
		tc.setOrderIndex(orderIndex);
		tc.setSample(sample);
		tc.setInputData(input);
		tc.setExpectedOutput(expected);
		return tc;
	}
}
