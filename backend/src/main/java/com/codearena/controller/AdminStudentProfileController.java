package com.codearena.controller;

import com.codearena.dto.AdminStudentProfileDtos.AdminActivityTimelineResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminCodingActivityItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptDetailResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMockTestsResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminStudentProfileOverviewResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminSubjectProgressItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminXpHistoryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.service.AdminStudentProfileService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Strictly read-only administrative endpoints exposing comprehensive student profile,
 * XP ledger history, coding activity, MCQ/quiz attempts, subject progress, and timeline events.
 */
@RestController
@RequestMapping("/api/admin/users/{userId}")
@PreAuthorize("hasRole('ADMIN')")
public class AdminStudentProfileController {

	private final AdminStudentProfileService profileService;

	public AdminStudentProfileController(AdminStudentProfileService profileService) {
		this.profileService = profileService;
	}

	@GetMapping("/profile")
	public ResponseEntity<AdminStudentProfileOverviewResponse> getStudentProfile(@PathVariable Long userId) {
		return ResponseEntity.ok(profileService.getOverview(userId));
	}

	@GetMapping("/xp-history")
	public ResponseEntity<AdminXpHistoryResponse> getXpHistory(
			@PathVariable Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size,
			@RequestParam(required = false) String activityType,
			@RequestParam(required = false) String subjectSlug,
			@RequestParam(required = false) String from,
			@RequestParam(required = false) String to
	) {
		return ResponseEntity.ok(profileService.getXpHistory(userId, page, size, activityType, subjectSlug, from, to));
	}

	@GetMapping("/coding-activity")
	public ResponseEntity<PagedResponse<AdminCodingActivityItemResponse>> getCodingActivity(
			@PathVariable Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "15") int size,
			@RequestParam(required = false) String verdict,
			@RequestParam(required = false) String subjectSlug,
			@RequestParam(required = false) String language,
			@RequestParam(required = false) String search,
			@RequestParam(defaultValue = "false") boolean firstSolveOnly
	) {
		return ResponseEntity.ok(profileService.getCodingActivity(
				userId, page, size, verdict, subjectSlug, language, search, firstSolveOnly
		));
	}

	@GetMapping("/mcq-history")
	public ResponseEntity<PagedResponse<AdminMcqAttemptItemResponse>> getMcqHistory(
			@PathVariable Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "15") int size,
			@RequestParam(required = false) String mode,
			@RequestParam(required = false) String status,
			@RequestParam(required = false) String subjectSlug
	) {
		return ResponseEntity.ok(profileService.getMcqHistory(userId, page, size, mode, status, subjectSlug));
	}

	@GetMapping("/mcq-attempts/{attemptId}")
	public ResponseEntity<AdminMcqAttemptDetailResponse> getMcqAttemptDetail(
			@PathVariable Long userId,
			@PathVariable Long attemptId
	) {
		return ResponseEntity.ok(profileService.getMcqAttemptDetail(userId, attemptId));
	}

	@GetMapping("/mock-tests")
	public ResponseEntity<AdminMockTestsResponse> getMockTests(
			@PathVariable Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "15") int size
	) {
		return ResponseEntity.ok(profileService.getMockTests(userId, page, size));
	}

	@GetMapping("/subject-progress")
	public ResponseEntity<List<AdminSubjectProgressItemResponse>> getSubjectProgress(@PathVariable Long userId) {
		return ResponseEntity.ok(profileService.getSubjectProgress(userId));
	}

	@GetMapping("/activity")
	public ResponseEntity<AdminActivityTimelineResponse> getActivityTimeline(
			@PathVariable Long userId,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size,
			@RequestParam(required = false) String category,
			@RequestParam(required = false) String from,
			@RequestParam(required = false) String to
	) {
		return ResponseEntity.ok(profileService.getActivityTimeline(userId, page, size, category, from, to));
	}
}
