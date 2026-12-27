package com.codearena.controller;

import com.codearena.dto.PagedResponse;
import com.codearena.dto.SqlChallengeDetailResponse;
import com.codearena.dto.SqlChallengeSummaryResponse;
import com.codearena.dto.SqlProgressResponse;
import com.codearena.dto.SqlQueryRequest;
import com.codearena.dto.SqlSubmissionHistoryResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.sql.SqlChallengeService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student endpoints for DBMS SQL challenges, sample metadata, submission history,
 * and SQL progress. Execution endpoints return HTTP 503 while SQL_RUNNER_ENABLED=false.
 */
@RestController
@RequestMapping("/api/sql")
public class SqlChallengeController {

	private final SqlChallengeService sqlChallengeService;

	public SqlChallengeController(SqlChallengeService sqlChallengeService) {
		this.sqlChallengeService = sqlChallengeService;
	}

	@GetMapping("/challenges")
	public ResponseEntity<PagedResponse<SqlChallengeSummaryResponse>> listChallenges(
			@RequestParam(required = false) String subjectSlug,
			@RequestParam(required = false) String topicSlug,
			@RequestParam(required = false) String difficulty,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size,
			Authentication authentication
	) {
		return ResponseEntity.ok(sqlChallengeService.listPublishedChallenges(
				requireEmail(authentication),
				subjectSlug,
				topicSlug,
				difficulty,
				page,
				size
		));
	}

	@GetMapping("/challenges/{slug}")
	public ResponseEntity<SqlChallengeDetailResponse> getChallenge(
			@PathVariable String slug,
			Authentication authentication
	) {
		return ResponseEntity.ok(sqlChallengeService.getPublishedChallenge(requireEmail(authentication), slug));
	}

	@GetMapping("/challenges/{slug}/submissions")
	public ResponseEntity<List<SqlSubmissionHistoryResponse>> getMySubmissions(
			@PathVariable String slug,
			Authentication authentication
	) {
		return ResponseEntity.ok(sqlChallengeService.getMySubmissions(requireEmail(authentication), slug));
	}

	@GetMapping("/progress")
	public ResponseEntity<SqlProgressResponse> getMyProgress(Authentication authentication) {
		return ResponseEntity.ok(sqlChallengeService.getMyProgress(requireEmail(authentication)));
	}

	@PostMapping("/challenges/{slug}/run")
	public ResponseEntity<Void> runQuery(
			@PathVariable String slug,
			@Valid @RequestBody SqlQueryRequest request,
			Authentication authentication
	) {
		sqlChallengeService.ensureExecutionEnabled(requireEmail(authentication), slug);
		return ResponseEntity.status(503).build();
	}

	@PostMapping("/challenges/{slug}/submit")
	public ResponseEntity<Void> submitQuery(
			@PathVariable String slug,
			@Valid @RequestBody SqlQueryRequest request,
			Authentication authentication
	) {
		sqlChallengeService.ensureExecutionEnabled(requireEmail(authentication), slug);
		return ResponseEntity.status(503).build();
	}

	private String requireEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
