package com.codearena.controller;

import com.codearena.dto.ProblemHintDtos.ProblemHintsStatusResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.ProblemHintService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student endpoints for reading and progressively unlocking problem hints.
 * Identity is taken exclusively from the verified JWT principal; clients cannot specify
 * user IDs, hint counts, or XP multipliers.
 */
@RestController
@RequestMapping("/api/problems/{slug}/hints")
public class ProblemHintController {

	private final ProblemHintService problemHintService;

	public ProblemHintController(ProblemHintService problemHintService) {
		this.problemHintService = problemHintService;
	}

	@GetMapping
	public ResponseEntity<ProblemHintsStatusResponse> getHintStatus(
			@PathVariable String slug,
			Authentication authentication
	) {
		return ResponseEntity.ok(problemHintService.getHintStatus(slug, requireEmail(authentication)));
	}

	@PostMapping("/{hintOrder}/reveal")
	public ResponseEntity<ProblemHintsStatusResponse> revealHint(
			@PathVariable String slug,
			@PathVariable int hintOrder,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				problemHintService.revealHint(slug, hintOrder, requireEmail(authentication))
		);
	}

	private String requireEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
