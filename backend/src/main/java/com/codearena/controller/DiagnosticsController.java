package com.codearena.controller;

import com.codearena.dto.JavaDiagnosticsDtos.DiagnosticsCapabilitiesResponse;
import com.codearena.dto.JavaDiagnosticsDtos.JavaDiagnosticRequest;
import com.codearena.dto.JavaDiagnosticsDtos.JavaDiagnosticResponse;
import com.codearena.service.JavaCompilerDiagnosticsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public, strictly non-executing static diagnostics endpoints.
 * Rate-limited per client IP by {@link com.codearena.security.RateLimitFilter}.
 */
@RestController
@RequestMapping("/api/diagnostics")
public class DiagnosticsController {

	private final JavaCompilerDiagnosticsService javaDiagnosticsService;

	public DiagnosticsController(JavaCompilerDiagnosticsService javaDiagnosticsService) {
		this.javaDiagnosticsService = javaDiagnosticsService;
	}

	@GetMapping("/capabilities")
	public ResponseEntity<DiagnosticsCapabilitiesResponse> getCapabilities() {
		return ResponseEntity.ok(javaDiagnosticsService.getCapabilities());
	}

	@PostMapping("/java")
	public ResponseEntity<JavaDiagnosticResponse> analyzeJava(@Valid @RequestBody JavaDiagnosticRequest request) {
		return ResponseEntity.ok(javaDiagnosticsService.analyze(
				request.sourceCode(),
				request.fileName(),
				request.requiredClass()
		));
	}
}
