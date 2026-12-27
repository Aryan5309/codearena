package com.codearena.controller;

import com.codearena.dto.AdminNotificationStatsResponse;
import com.codearena.dto.AdminSendNotificationRequest;
import com.codearena.entity.User;
import com.codearena.service.AdminAuditService;
import com.codearena.service.NotificationService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative notification oversight and targeted dispatch endpoints.
 */
@RestController
@RequestMapping("/api/admin/notifications")
@PreAuthorize("hasRole('ADMIN')")
public class AdminNotificationController {

	private final NotificationService notificationService;
	private final AdminAuditService adminAuditService;

	public AdminNotificationController(
			NotificationService notificationService,
			AdminAuditService adminAuditService
	) {
		this.notificationService = notificationService;
		this.adminAuditService = adminAuditService;
	}

	@GetMapping
	public ResponseEntity<AdminNotificationStatsResponse> getNotificationStats() {
		return ResponseEntity.ok(notificationService.getAdminNotificationStats());
	}

	@PostMapping
	public ResponseEntity<Map<String, Object>> sendTargetedNotification(
			@Valid @RequestBody AdminSendNotificationRequest request,
			Authentication authentication
	) {
		User admin = adminAuditService.requireActiveAdmin(authentication.getName());
		int sentCount = notificationService.sendTargetedNotification(admin, request);
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(Map.of("sentCount", sentCount));
	}
}
