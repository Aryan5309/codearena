package com.codearena.controller;

import com.codearena.dto.AdminProblemDetailResponse;
import com.codearena.dto.AdminProblemPublishRequest;
import com.codearena.dto.AdminProblemRequest;
import com.codearena.dto.AdminProblemSummaryResponse;
import com.codearena.dto.AdminTestCaseDto;
import com.codearena.dto.AdminTestCaseRequest;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProblemBankImportReport;
import com.codearena.dto.Stage21ImportReport;
import com.codearena.entity.Difficulty;
import com.codearena.service.AdminProblemService;
import com.codearena.service.Stage20ProblemBankImportService;
import com.codearena.service.Stage21ProblemBankImportService;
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
 * Administrative problem and test-case management endpoints.
 */
@RestController
@RequestMapping("/api/admin/problems")
@PreAuthorize("hasRole('ADMIN')")
public class AdminProblemController {

	private final AdminProblemService problemService;
	private final Stage20ProblemBankImportService problemBankImportService;
	private final Stage21ProblemBankImportService stage21ProblemBankImportService;

	public AdminProblemController(
			AdminProblemService problemService,
			Stage20ProblemBankImportService problemBankImportService,
			Stage21ProblemBankImportService stage21ProblemBankImportService
	) {
		this.problemService = problemService;
		this.problemBankImportService = problemBankImportService;
		this.stage21ProblemBankImportService = stage21ProblemBankImportService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminProblemSummaryResponse>> searchProblems(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) Long subjectId,
			@RequestParam(required = false) Difficulty difficulty,
			@RequestParam(required = false) Boolean published,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(
				problemService.searchProblems(search, subjectId, difficulty, published, page, size)
		);
	}

	@GetMapping("/{id}")
	public ResponseEntity<AdminProblemDetailResponse> getProblemDetail(@PathVariable Long id) {
		return ResponseEntity.ok(problemService.getProblemDetail(id));
	}

	@PostMapping
	public ResponseEntity<AdminProblemDetailResponse> createProblem(
			@Valid @RequestBody AdminProblemRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(problemService.createProblem(authentication.getName(), request));
	}

	@PutMapping("/{id}")
	public ResponseEntity<AdminProblemDetailResponse> updateProblem(
			@PathVariable Long id,
			@Valid @RequestBody AdminProblemRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(problemService.updateProblem(authentication.getName(), id, request));
	}

	@PatchMapping("/{id}/publish")
	public ResponseEntity<AdminProblemDetailResponse> publishProblem(
			@PathVariable Long id,
			@Valid @RequestBody AdminProblemPublishRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				problemService.setProblemPublished(authentication.getName(), id, request.published())
		);
	}

	@PostMapping("/{id}/test-cases")
	public ResponseEntity<AdminTestCaseDto> addTestCase(
			@PathVariable Long id,
			@Valid @RequestBody AdminTestCaseRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(problemService.addTestCase(authentication.getName(), id, request));
	}

	@PutMapping("/{id}/test-cases/{testCaseId}")
	public ResponseEntity<AdminTestCaseDto> updateTestCase(
			@PathVariable Long id,
			@PathVariable Long testCaseId,
			@Valid @RequestBody AdminTestCaseRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				problemService.updateTestCase(authentication.getName(), id, testCaseId, request)
		);
	}

	@DeleteMapping("/{id}/test-cases/{testCaseId}")
	public ResponseEntity<Void> deleteTestCase(
			@PathVariable Long id,
			@PathVariable Long testCaseId,
			Authentication authentication
	) {
		problemService.deleteTestCase(authentication.getName(), id, testCaseId);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/import-stage20")
	public ResponseEntity<ProblemBankImportReport> importStage20Bank(Authentication authentication) {
		return ResponseEntity.ok(problemBankImportService.importStage20Bank(authentication.getName()));
	}

	@PostMapping("/import-stage21")
	public ResponseEntity<Stage21ImportReport> importStage21Bank(
			@RequestParam(defaultValue = "false") boolean dryRun,
			Authentication authentication
	) {
		return ResponseEntity.ok(stage21ProblemBankImportService.importStage21Bank(authentication.getName(), dryRun));
	}
}
