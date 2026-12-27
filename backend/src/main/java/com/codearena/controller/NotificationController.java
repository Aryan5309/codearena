package com.codearena.controller;

import com.codearena.dto.MarkAllReadResponse;
import com.codearena.dto.NotificationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.UnreadCountResponse;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student Notification Centre endpoints.
 * Every query and update is strictly scoped to the authenticated principal.
 */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

	private final NotificationService notificationService;

	public NotificationController(NotificationService notificationService) {
		this.notificationService = notificationService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<NotificationResponse>> getNotifications(
			@RequestParam(defaultValue = "all") String filter,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "15") int size,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				notificationService.getNotifications(requireEmail(authentication), filter, page, size)
		);
	}

	@GetMapping("/unread-count")
	public ResponseEntity<UnreadCountResponse> getUnreadCount(Authentication authentication) {
		return ResponseEntity.ok(notificationService.getUnreadCount(requireEmail(authentication)));
	}

	@PatchMapping("/{id}/read")
	public ResponseEntity<NotificationResponse> markAsRead(
			@PathVariable Long id,
			Authentication authentication
	) {
		return ResponseEntity.ok(notificationService.markAsRead(requireEmail(authentication), id));
	}

	@PatchMapping("/read-all")
	public ResponseEntity<MarkAllReadResponse> markAllAsRead(Authentication authentication) {
		return ResponseEntity.ok(notificationService.markAllAsRead(requireEmail(authentication)));
	}

	private String requireEmail(Authentication authentication) {
		if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return authentication.getName();
	}
}
