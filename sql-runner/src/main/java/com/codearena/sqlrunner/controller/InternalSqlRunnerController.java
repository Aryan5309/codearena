package com.codearena.sqlrunner.controller;

import com.codearena.sqlrunner.contract.SqlRunnerExecuteRequest;
import com.codearena.sqlrunner.contract.SqlRunnerExecuteResponse;
import com.codearena.sqlrunner.contract.SqlRunnerHealthResponse;
import com.codearena.sqlrunner.contract.SqlRunnerValidateRequest;
import com.codearena.sqlrunner.service.SqlExecutionOrchestrator;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal service-to-service endpoints protected by {@code InternalTokenAuthFilter}.
 * Never exposed to student browsers directly.
 */
@RestController
@RequestMapping("/internal/sql")
public class InternalSqlRunnerController {

	private final SqlExecutionOrchestrator orchestrator;

	public InternalSqlRunnerController(SqlExecutionOrchestrator orchestrator) {
		this.orchestrator = orchestrator;
	}

	@PostMapping("/execute")
	public ResponseEntity<SqlRunnerExecuteResponse> execute(@RequestBody SqlRunnerExecuteRequest request) {
		return ResponseEntity.ok(orchestrator.execute(request));
	}

	@PostMapping("/validate")
	public ResponseEntity<SqlRunnerExecuteResponse> validate(@RequestBody SqlRunnerValidateRequest request) {
		return ResponseEntity.ok(orchestrator.validate(request));
	}

	@GetMapping("/health")
	public ResponseEntity<SqlRunnerHealthResponse> health() {
		return ResponseEntity.ok(orchestrator.getHealth());
	}
}
