package com.codearena.controller;

import com.codearena.dto.AdminUserDetailResponse;
import com.codearena.dto.AdminUserStatusRequest;
import com.codearena.dto.AdminUserSummaryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.UserRole;
import com.codearena.service.AdminUserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative user management endpoints (never exposes passwords or tokens).
 */
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

	private final AdminUserService userService;

	public AdminUserController(AdminUserService userService) {
		this.userService = userService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<AdminUserSummaryResponse>> searchUsers(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) Boolean active,
			@RequestParam(required = false) UserRole role,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size
	) {
		return ResponseEntity.ok(userService.searchUsers(search, active, role, page, size));
	}

	@GetMapping("/{id}")
	public ResponseEntity<AdminUserDetailResponse> getUserDetail(@PathVariable Long id) {
		return ResponseEntity.ok(userService.getUserDetail(id));
	}

	@PatchMapping("/{id}/status")
	public ResponseEntity<AdminUserSummaryResponse> updateUserStatus(
			@PathVariable Long id,
			@Valid @RequestBody AdminUserStatusRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				userService.updateUserStatus(authentication.getName(), id, request.active())
		);
	}

	@PatchMapping("/{id}/role")
	public ResponseEntity<AdminUserSummaryResponse> updateUserRole(
			@PathVariable Long id,
			@Valid @RequestBody com.codearena.dto.AdminUserRoleRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(
				userService.updateUserRole(authentication.getName(), id, request.role())
		);
	}
}
