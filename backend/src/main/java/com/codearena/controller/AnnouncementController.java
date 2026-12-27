package com.codearena.controller;

import com.codearena.dto.PagedResponse;
import com.codearena.dto.PublicAnnouncementResponse;
import com.codearena.entity.AnnouncementType;
import com.codearena.service.AdminAnnouncementService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only endpoints for published platform updates and announcements.
 */
@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {

	private final AdminAnnouncementService announcementService;

	public AnnouncementController(AdminAnnouncementService announcementService) {
		this.announcementService = announcementService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<PublicAnnouncementResponse>> getPublishedAnnouncements(
			@RequestParam(required = false) AnnouncementType type,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "15") int size
	) {
		return ResponseEntity.ok(announcementService.getPublishedAnnouncements(type, page, size));
	}
}
