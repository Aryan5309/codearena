package com.codearena.controller;

import com.codearena.dto.AdminAnnouncementRequest;
import com.codearena.dto.AdminAnnouncementResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import com.codearena.service.AdminAnnouncementService;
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
 * Administrative endpoints for creating, editing, publishing, unpublishing, and archiving announcements.
 */
@RestController
@RequestMapping("/api/admin/announcements")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAnnouncementController {

	private final AdminAnnouncementService announcementService;

	public AdminAnnouncementController(AdminAnnouncementService announcementService) {
		this.announcementService = announcementService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminAnnouncementResponse>> getAnnouncements(
			@RequestParam(required = false) AnnouncementStatus status,
			@RequestParam(required = false) AnnouncementType type,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(announcementService.getAnnouncements(status, type, page, size));
	}

	@PostMapping
	public ResponseEntity<AdminAnnouncementResponse> createAnnouncement(
			@Valid @RequestBody AdminAnnouncementRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(announcementService.createAnnouncement(authentication.getName(), request));
	}

	@PutMapping("/{id}")
	public ResponseEntity<AdminAnnouncementResponse> updateAnnouncement(
			@PathVariable Long id,
			@Valid @RequestBody AdminAnnouncementRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				announcementService.updateAnnouncement(authentication.getName(), id, request)
		);
	}

	@PatchMapping("/{id}/publish")
	public ResponseEntity<AdminAnnouncementResponse> publishAnnouncement(
			@PathVariable Long id,
			Authentication authentication
	) {
		return ResponseEntity.ok(announcementService.publishAnnouncement(authentication.getName(), id));
	}

	@PatchMapping("/{id}/unpublish")
	public ResponseEntity<AdminAnnouncementResponse> unpublishAnnouncement(
			@PathVariable Long id,
			Authentication authentication
	) {
		return ResponseEntity.ok(announcementService.unpublishAnnouncement(authentication.getName(), id));
	}

	@PatchMapping("/{id}/archive")
	public ResponseEntity<AdminAnnouncementResponse> archiveAnnouncement(
			@PathVariable Long id,
			Authentication authentication
	) {
		return ResponseEntity.ok(announcementService.archiveAnnouncement(authentication.getName(), id));
	}
}
