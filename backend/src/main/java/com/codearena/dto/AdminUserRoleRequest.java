package com.codearena.dto;

import com.codearena.entity.UserRole;
import jakarta.validation.constraints.NotNull;

/**
 * Request body for promoting or demoting a user account role.
 */
public record AdminUserRoleRequest(
		@NotNull(message = "Role is required.")
		UserRole role
) {
}
