package com.codearena.controller;

import com.codearena.dto.AdminSqlChallengeDetailResponse;
import com.codearena.dto.AdminSqlChallengeRequest;
import com.codearena.dto.AdminSqlChallengeSummaryResponse;
import com.codearena.dto.AdminSqlPublishRequest;
import com.codearena.dto.AdminSqlTestCaseRequest;
import com.codearena.dto.AdminSqlTestCaseResponse;
import com.codearena.dto.AdminSqlValidateRequest;
import com.codearena.dto.AdminSqlValidationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.SqlContentImportReport;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.service.sql.AdminSqlChallengeService;
import com.codearena.service.sql.SqlContentPackImportService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative SQL challenge and dataset management endpoints requiring ROLE_ADMIN.
 */
@RestController
@RequestMapping("/api/admin/sql/challenges")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSqlChallengeController {

	private final AdminSqlChallengeService adminSqlChallengeService;
	private final SqlContentPackImportService contentPackImportService;

	public AdminSqlChallengeController(
			AdminSqlChallengeService adminSqlChallengeService,
			SqlContentPackImportService contentPackImportService
	) {
		this.adminSqlChallengeService = adminSqlChallengeService;
		this.contentPackImportService = contentPackImportService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminSqlChallengeSummaryResponse>> searchChallenges(
			@RequestParam(required = false) Long subjectId,
			@RequestParam(required = false) Long topicId,
			@RequestParam(required = false) Difficulty difficulty,
			@RequestParam(required = false) SqlChallengeMode mode,
			@RequestParam(required = false) Boolean published,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(adminSqlChallengeService.searchChallenges(
				subjectId, topicId, difficulty, mode, published, page, size
		));
	}

	@GetMapping("/{id}")
	public ResponseEntity<AdminSqlChallengeDetailResponse> getChallengeDetail(@PathVariable Long id) {
		return ResponseEntity.ok(adminSqlChallengeService.getChallengeDetail(id));
	}

	@PostMapping
	public ResponseEntity<AdminSqlChallengeDetailResponse> createChallenge(
			@Valid @RequestBody AdminSqlChallengeRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(adminSqlChallengeService.createChallenge(authentication.getName(), request));
	}

	@PutMapping("/{id}")
	public ResponseEntity<AdminSqlChallengeDetailResponse> updateChallenge(
			@PathVariable Long id,
			@Valid @RequestBody AdminSqlChallengeRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(adminSqlChallengeService.updateChallenge(authentication.getName(), id, request));
	}

	@PatchMapping("/{id}/publish")
	public ResponseEntity<AdminSqlChallengeDetailResponse> setPublished(
			@PathVariable Long id,
			@Valid @RequestBody AdminSqlPublishRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				adminSqlChallengeService.setPublished(authentication.getName(), id, request.published())
		);
	}

	@PostMapping("/{id}/test-cases")
	public ResponseEntity<AdminSqlTestCaseResponse> addTestCase(
			@PathVariable Long id,
			@Valid @RequestBody AdminSqlTestCaseRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(adminSqlChallengeService.addTestCase(authentication.getName(), id, request));
	}

	@PutMapping("/{id}/test-cases/{testCaseId}")
	public ResponseEntity<AdminSqlTestCaseResponse> updateTestCase(
			@PathVariable Long id,
			@PathVariable Long testCaseId,
			@Valid @RequestBody AdminSqlTestCaseRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				adminSqlChallengeService.updateTestCase(authentication.getName(), id, testCaseId, request)
		);
	}

	@DeleteMapping("/{id}/test-cases/{testCaseId}")
	public ResponseEntity<Void> deleteTestCase(
			@PathVariable Long id,
			@PathVariable Long testCaseId,
			Authentication authentication
	) {
		adminSqlChallengeService.deleteTestCase(authentication.getName(), id, testCaseId);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/{id}/validate")
	public ResponseEntity<AdminSqlValidationResponse> validateChallenge(
			@PathVariable Long id,
			@Valid @RequestBody AdminSqlValidateRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				adminSqlChallengeService.validateChallenge(authentication.getName(), id, request)
		);
	}

	@PostMapping("/import-stage19-4")
	public ResponseEntity<SqlContentImportReport> importStage194ContentPack(Authentication authentication) {
		return ResponseEntity.ok(contentPackImportService.importStage194ContentPack(authentication.getName()));
	}
}
