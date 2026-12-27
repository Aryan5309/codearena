package com.codearena.controller;

import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.SubmissionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated endpoints for running code on sample cases (non-persistent), enqueuing durable
 * graded submissions (HTTP 202 Accepted), polling job status, and viewing submission history.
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
	public ResponseEntity<SubmissionJobResponse> submitSolution(
			@PathVariable String slug,
			@Valid @RequestBody CodeExecutionRequest request,
			@RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
			Authentication authentication
	) {
		SubmissionJobResponse job = submissionService.enqueueSubmission(
				slug,
				request,
				requireAuthenticatedEmail(authentication),
				idempotencyKey
		);
		return ResponseEntity.status(HttpStatus.ACCEPTED).body(job);
	}

	@GetMapping("/submissions/jobs/{jobId}")
	public ResponseEntity<SubmissionJobResponse> getSubmissionJob(
			@PathVariable String slug,
			@PathVariable Long jobId,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				submissionService.getSubmissionJob(slug, jobId, requireAuthenticatedEmail(authentication))
		);
	}

	@GetMapping("/submissions/active")
	public ResponseEntity<List<SubmissionJobResponse>> getActiveSubmissionJobs(
			@PathVariable String slug,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				submissionService.getActiveSubmissionJobs(slug, requireAuthenticatedEmail(authentication))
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
