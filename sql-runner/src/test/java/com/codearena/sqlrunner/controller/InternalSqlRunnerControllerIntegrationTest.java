package com.codearena.sqlrunner.controller;

import com.codearena.sqlrunner.security.InternalTokenAuthFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
		"sql-runner.internal-token=test-internal-runner-token-32-chars",
		"sql-runner.max-concurrency=2",
		"sql-runner.dml-enabled=false"
})
class InternalSqlRunnerControllerIntegrationTest {

	private static final String TOKEN = "test-internal-runner-token-32-chars";

	@Autowired
	private MockMvc mockMvc;

	@Test
	void healthEndpointRequiresValidInternalTokenAndReportsDownWhenNoSandbox() throws Exception {
		mockMvc.perform(get("/internal/sql/health"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/internal/sql/health")
						.header(InternalTokenAuthFilter.TOKEN_HEADER, "bad-token"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/internal/sql/health")
						.header(InternalTokenAuthFilter.TOKEN_HEADER, TOKEN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("DOWN"))
				.andExpect(jsonPath("$.availableSlots").value(2))
				.andExpect(jsonPath("$.maxConcurrency").value(2));
	}

	@Test
	void executeAndValidateFailClosedWith503AndNeverReturnFakeSuccess() throws Exception {
		String executeBody = """
				{
				  "correlationId": "c-100",
				  "challengeSlug": "select-all",
				  "mode": "QUERY",
				  "query": "SELECT 1;",
				  "schemaSql": "CREATE TABLE t(id INT);",
				  "maxExecutionMs": 2000,
				  "maxRows": 500,
				  "maxOutputBytes": 262144,
				  "testCases": [{"testCaseId": 1, "orderIndex": 0, "seedSql": "INSERT INTO t VALUES (1);", "verificationQuery": null}]
				}
				""";

		mockMvc.perform(post("/internal/sql/execute")
						.contentType(MediaType.APPLICATION_JSON)
						.content(executeBody))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/internal/sql/execute")
						.header(InternalTokenAuthFilter.TOKEN_HEADER, TOKEN)
						.contentType(MediaType.APPLICATION_JSON)
						.content(executeBody))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value("UNAVAILABLE"))
				.andExpect(jsonPath("$.errorCode").value("SANDBOX_UNAVAILABLE"));

		String validateBody = """
				{
				  "correlationId": "v-100",
				  "challengeSlug": "select-all",
				  "mode": "QUERY",
				  "schemaSql": "CREATE TABLE t(id INT);",
				  "referenceQuery": "SELECT id FROM t;",
				  "maxExecutionMs": 2000,
				  "maxRows": 500,
				  "testCases": [{"testCaseId": 1, "orderIndex": 0, "seedSql": "INSERT INTO t VALUES (1);", "verificationQuery": null}]
				}
				""";

		mockMvc.perform(post("/internal/sql/validate")
						.header(InternalTokenAuthFilter.TOKEN_HEADER, TOKEN)
						.contentType(MediaType.APPLICATION_JSON)
						.content(validateBody))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value("UNAVAILABLE"));
	}

	@Test
	void rejectsOversizedLimitsWith400() throws Exception {
		String badLimitsBody = """
				{
				  "correlationId": "c-bad",
				  "challengeSlug": "select-all",
				  "mode": "QUERY",
				  "query": "SELECT 1;",
				  "schemaSql": "CREATE TABLE t(id INT);",
				  "maxExecutionMs": 2001,
				  "maxRows": 500,
				  "maxOutputBytes": 262144,
				  "testCases": [{"testCaseId": 1, "orderIndex": 0, "seedSql": "INSERT INTO t VALUES (1);", "verificationQuery": null}]
				}
				""";

		mockMvc.perform(post("/internal/sql/execute")
						.header(InternalTokenAuthFilter.TOKEN_HEADER, TOKEN)
						.contentType(MediaType.APPLICATION_JSON)
						.content(badLimitsBody))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
	}
}
