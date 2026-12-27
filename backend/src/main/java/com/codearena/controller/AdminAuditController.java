package com.codearena.controller;

import com.codearena.dto.AdminAuditLogResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.service.AdminAuditService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only audit log endpoints exposed exclusively to administrators.
 */
@RestController
@RequestMapping("/api/admin/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {

	private final AdminAuditService adminAuditService;

	public AdminAuditController(AdminAuditService adminAuditService) {
		this.adminAuditService = adminAuditService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminAuditLogResponse>> getAuditLogs(
			@RequestParam(required = false) String actionType,
			@RequestParam(required = false) String targetEntity,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(adminAuditService.getAuditLogs(actionType, targetEntity, page, size));
	}
}
