package com.codearena.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codearena.config.Judge0Properties;
import com.codearena.config.SqlRunnerProperties;
import com.codearena.config.SubmissionQueueProperties;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class ExecutionCapabilitiesControllerTest {

	@Test
	void reportsDisabledCapabilitiesHonestlyWithoutLeakingSecrets() throws Exception {
		Judge0Properties judge0 = new Judge0Properties();
		judge0.setEnabled(false);
		judge0.setApiKey("super-secret-token");
		judge0.setBaseUrl("https://internal.provider.example");

		SubmissionQueueProperties queue = new SubmissionQueueProperties();
		queue.setWorkerEnabled(false);

		SqlRunnerProperties sql = new SqlRunnerProperties();
		sql.setEnabled(false);
		sql.setInternalToken("internal-sql-secret");

		MockMvc mockMvc = MockMvcBuilders
				.standaloneSetup(new ExecutionCapabilitiesController(judge0, queue, sql))
				.build();

		mockMvc.perform(get("/api/execution/capabilities"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.codeExecutionEnabled").value(false))
				.andExpect(jsonPath("$.submissionQueueEnabled").value(false))
				.andExpect(jsonPath("$.sqlExecutionEnabled").value(false))
				.andExpect(jsonPath("$.runSupported").value(false))
				.andExpect(jsonPath("$.submitSupported").value(false))
				.andExpect(jsonPath("$.supportedLanguages.length()").value(5))
				.andExpect(jsonPath("$.unavailableReason").isString())
				.andExpect(result -> {
					String body = result.getResponse().getContentAsString();
					if (body.contains("super-secret-token")
							|| body.contains("internal-sql-secret")
							|| body.contains("internal.provider.example")) {
						throw new AssertionError("Secret leaked in capabilities response: " + body);
					}
				});
	}

	@Test
	void submitRequiresBothJudge0AndQueueWorker() throws Exception {
		Judge0Properties judge0 = new Judge0Properties();
		judge0.setEnabled(true);

		SubmissionQueueProperties queue = new SubmissionQueueProperties();
		queue.setWorkerEnabled(false);

		SqlRunnerProperties sql = new SqlRunnerProperties();
		sql.setEnabled(false);

		MockMvc mockMvc = MockMvcBuilders
				.standaloneSetup(new ExecutionCapabilitiesController(judge0, queue, sql))
				.build();

		mockMvc.perform(get("/api/execution/capabilities"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.runSupported").value(true))
				.andExpect(jsonPath("$.submitSupported").value(false));

		queue.setWorkerEnabled(true);
		mockMvc.perform(get("/api/execution/capabilities"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.runSupported").value(true))
				.andExpect(jsonPath("$.submitSupported").value(true));
	}
}
