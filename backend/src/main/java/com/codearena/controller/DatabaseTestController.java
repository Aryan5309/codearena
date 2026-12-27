package com.codearena.controller;

import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Restricted administrator diagnostic endpoint for verifying live SQL connectivity to TiDB Cloud.
 */
@RestController
@RequestMapping("/api")
@PreAuthorize("hasRole('ADMIN')")
public class DatabaseTestController {

	private static final String TEST_SQL =
			"SELECT DATABASE() AS database_name, VERSION() AS server_version";

	private final JdbcTemplate jdbcTemplate;

	public DatabaseTestController(JdbcTemplate jdbcTemplate) {
		this.jdbcTemplate = jdbcTemplate;
	}

	@GetMapping("/db-test")
	public ResponseEntity<Map<String, Object>> testDatabaseConnection() {
		try {
			Map<String, Object> result = jdbcTemplate.queryForMap(TEST_SQL);
			return ResponseEntity.ok(result);
		} catch (DataAccessException ex) {
			// Return a safe, generic error without exposing credentials, URLs, or stack traces
			return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
					.body(Map.of(
							"status", "DOWN",
							"message", "Database connection failed. Please check database availability and environment configuration."
					));
		}
	}
}
