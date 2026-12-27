package com.codearena.controller;

import com.codearena.dto.McqAnswerResultResponse;
import com.codearena.dto.McqAnswerSubmitRequest;
import com.codearena.dto.McqAttemptCreateRequest;
import com.codearena.dto.McqAttemptCreatedResponse;
import com.codearena.dto.McqAttemptDetailResponse;
import com.codearena.dto.McqAttemptSubmitRequest;
import com.codearena.dto.McqAttemptSummaryResponse;
import com.codearena.dto.McqQuestionPublicResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.McqService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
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
 * Authenticated student endpoints for MCQ practice, quiz attempts, and attempt history.
 */
@RestController
@RequestMapping("/api/mcq")
public class McqController {

	private final McqService mcqService;

	public McqController(McqService mcqService) {
		this.mcqService = mcqService;
	}

	@GetMapping("/questions")
	public ResponseEntity<PagedResponse<McqQuestionPublicResponse>> listQuestions(
			@RequestParam(required = false) String subjectSlug,
			@RequestParam(required = false) String topicSlug,
			@RequestParam(required = false) String difficulty,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.listPublishedQuestions(
				requireEmail(authentication),
				subjectSlug,
				topicSlug,
				difficulty,
				page,
				size
		));
	}

	@GetMapping("/questions/{questionId}")
	public ResponseEntity<McqQuestionPublicResponse> getQuestion(
			@PathVariable Long questionId,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.getPublishedQuestion(requireEmail(authentication), questionId));
	}

	@PostMapping("/questions/{questionId}/submit")
	public ResponseEntity<McqAnswerResultResponse> submitAnswer(
			@PathVariable Long questionId,
			@Valid @RequestBody McqAnswerSubmitRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.submitSingleAnswer(
				requireEmail(authentication),
				questionId,
				request.selectedOption()
		));
	}

	@PostMapping("/attempts")
	public ResponseEntity<McqAttemptCreatedResponse> createAttempt(
			@Valid @RequestBody McqAttemptCreateRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(mcqService.createAttempt(requireEmail(authentication), request));
	}

	@PostMapping("/attempts/{attemptId}/submit")
	public ResponseEntity<McqAttemptDetailResponse> submitAttempt(
			@PathVariable Long attemptId,
			@Valid @RequestBody McqAttemptSubmitRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.submitAttempt(requireEmail(authentication), attemptId, request));
	}

	@GetMapping("/attempts/history")
	public ResponseEntity<List<McqAttemptSummaryResponse>> getAttemptHistory(Authentication authentication) {
		return ResponseEntity.ok(mcqService.getAttemptHistory(requireEmail(authentication)));
	}

	@GetMapping("/attempts/{attemptId}")
	public ResponseEntity<McqAttemptDetailResponse> getAttempt(
			@PathVariable Long attemptId,
			Authentication authentication
	) {
		return ResponseEntity.ok(mcqService.getOwnedAttempt(requireEmail(authentication), attemptId));
	}

	private String requireEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
