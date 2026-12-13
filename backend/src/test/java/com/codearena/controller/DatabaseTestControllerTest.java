package com.codearena.controller;

import java.util.Map;
import com.codearena.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(DatabaseTestController.class)
@AutoConfigureMockMvc(addFilters = false)
class DatabaseTestControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private JdbcTemplate jdbcTemplate;

	@MockitoBean
	private JwtService jwtService;

	@Test
	void dbTestReturnsDatabaseNameAndServerVersionWhenConnected() throws Exception {
		when(jdbcTemplate.queryForMap("SELECT DATABASE() AS database_name, VERSION() AS server_version"))
				.thenReturn(Map.of(
						"database_name", "codearena_db",
						"server_version", "8.0.11-TiDB-v7.5.2-serverless"
				));

		mockMvc.perform(get("/api/db-test"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.database_name").value("codearena_db"))
				.andExpect(jsonPath("$.server_version").value("8.0.11-TiDB-v7.5.2-serverless"));
	}

	@Test
	void dbTestReturnsServiceUnavailableWithoutExposingSecretsOnFailure() throws Exception {
		when(jdbcTemplate.queryForMap("SELECT DATABASE() AS database_name, VERSION() AS server_version"))
				.thenThrow(new DataAccessResourceFailureException("Simulated connection failure"));

		mockMvc.perform(get("/api/db-test"))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value("DOWN"))
				.andExpect(jsonPath("$.message").exists());
	}
}
