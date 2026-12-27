package com.codearena.controller;

import com.codearena.dto.AdminSubmissionDetailResponse;
import com.codearena.dto.AdminSubmissionSummaryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.service.AdminSubmissionService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative submission inspection endpoints (paginated; never exposes hidden test cases).
 */
@RestController
@RequestMapping("/api/admin/submissions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSubmissionController {

	private final AdminSubmissionService submissionService;

	public AdminSubmissionController(AdminSubmissionService submissionService) {
		this.submissionService = submissionService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminSubmissionSummaryResponse>> searchSubmissions(
			@RequestParam(required = false) String username,
			@RequestParam(required = false) Long subjectId,
			@RequestParam(required = false) Long problemId,
			@RequestParam(required = false) String language,
			@RequestParam(required = false) SubmissionVerdict verdict,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(
				submissionService.searchSubmissions(username, subjectId, problemId, language, verdict, page, size)
		);
	}

	@GetMapping("/{id}")
	public ResponseEntity<AdminSubmissionDetailResponse> getSubmissionDetail(@PathVariable Long id) {
		return ResponseEntity.ok(submissionService.getSubmissionDetail(id));
	}
}
