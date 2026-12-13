package com.codearena.controller;

import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.SolvedProblemResponse;
import com.codearena.dto.UserProfileResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.AuthService;
import com.codearena.service.ProfileStatsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes authenticated student profile, statistics, and submission history endpoints.
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

	private final AuthService authService;
	private final ProfileStatsService profileStatsService;

	public UserController(AuthService authService, ProfileStatsService profileStatsService) {
		this.authService = authService;
		this.profileStatsService = profileStatsService;
	}

	@GetMapping("/me")
	public ResponseEntity<UserProfileResponse> getCurrentUserProfile(Authentication authentication) {
		return ResponseEntity.ok(authService.getProfileByEmail(requireAuthenticatedEmail(authentication)));
	}

	@GetMapping("/me/stats")
	public ResponseEntity<ProfileStatsResponse> getMyStats(Authentication authentication) {
		return ResponseEntity.ok(profileStatsService.getMyStats(requireAuthenticatedEmail(authentication)));
	}

	@GetMapping("/me/submissions")
	public ResponseEntity<PagedResponse<UserSubmissionItemResponse>> getMySubmissions(
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "10") int size,
			@RequestParam(required = false) String verdict,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				profileStatsService.getMySubmissions(requireAuthenticatedEmail(authentication), page, size, verdict)
		);
	}

	@GetMapping("/me/solves")
	public ResponseEntity<PagedResponse<SolvedProblemResponse>> getMySolvedProblems(
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "10") int size,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				profileStatsService.getMySolvedProblems(requireAuthenticatedEmail(authentication), page, size)
		);
	}

	private String requireAuthenticatedEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
