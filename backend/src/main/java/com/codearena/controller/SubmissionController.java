package com.codearena.controller;

import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionResultResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.SubmissionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated endpoints for running code on sample cases, submitting solutions,
 * and viewing a student's submission history on a problem.
 */
@RestController
@RequestMapping("/api/problems/{slug}")
public class SubmissionController {

	private final SubmissionService submissionService;

	public SubmissionController(SubmissionService submissionService) {
		this.submissionService = submissionService;
	}

	@PostMapping("/run")
	public ResponseEntity<RunCodeResponse> runCode(
			@PathVariable String slug,
			@Valid @RequestBody CodeExecutionRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				submissionService.runCode(slug, request, requireAuthenticatedEmail(authentication))
		);
	}

	@PostMapping("/submit")
	public ResponseEntity<SubmissionResultResponse> submitSolution(
			@PathVariable String slug,
			@Valid @RequestBody CodeExecutionRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				submissionService.submitSolution(slug, request, requireAuthenticatedEmail(authentication))
		);
	}

	@GetMapping("/submissions")
	public ResponseEntity<List<SubmissionHistoryResponse>> getProblemSubmissions(
			@PathVariable String slug,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				submissionService.getProblemSubmissions(slug, requireAuthenticatedEmail(authentication))
		);
	}

	private String requireAuthenticatedEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
