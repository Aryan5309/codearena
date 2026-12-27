package com.codearena.controller;

import com.codearena.dto.AdminMcqQuestionRequest;
import com.codearena.dto.AdminMcqQuestionResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.Difficulty;
import com.codearena.service.McqService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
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
 * Administrative MCQ question management endpoints requiring ROLE_ADMIN.
 */
@RestController
@RequestMapping("/api/admin/mcq/questions")
@PreAuthorize("hasRole('ADMIN')")
public class AdminMcqController {

	private final McqService mcqService;

	public AdminMcqController(McqService mcqService) {
		this.mcqService = mcqService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminMcqQuestionResponse>> searchQuestions(
			@RequestParam(required = false) Long subjectId,
			@RequestParam(required = false) Long topicId,
			@RequestParam(required = false) Difficulty difficulty,
			@RequestParam(required = false) Boolean published,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(mcqService.searchAdminQuestions(
				subjectId,
				topicId,
				difficulty,
				published,
				page,
				size
		));
	}

	@GetMapping("/{questionId}")
	public ResponseEntity<AdminMcqQuestionResponse> getQuestion(@PathVariable Long questionId) {
		return ResponseEntity.ok(mcqService.getAdminQuestion(questionId));
	}

	@PostMapping
	public ResponseEntity<AdminMcqQuestionResponse> createQuestion(
			@Valid @RequestBody AdminMcqQuestionRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(mcqService.createQuestion(authentication.getName(), request));
	}

	@PutMapping("/{questionId}")
	public ResponseEntity<AdminMcqQuestionResponse> updateQuestion(
			@PathVariable Long questionId,
			@Valid @RequestBody AdminMcqQuestionRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.updateQuestion(authentication.getName(), questionId, request));
	}

	@PatchMapping("/{questionId}/publish")
	public ResponseEntity<AdminMcqQuestionResponse> publishQuestion(
			@PathVariable Long questionId,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.setQuestionPublished(authentication.getName(), questionId, true));
	}

	@PatchMapping("/{questionId}/unpublish")
	public ResponseEntity<AdminMcqQuestionResponse> unpublishQuestion(
			@PathVariable Long questionId,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.setQuestionPublished(authentication.getName(), questionId, false));
	}
}
