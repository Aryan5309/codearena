package com.codearena.service;

import com.codearena.dto.AdminAuditLogResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.AdminAuditLog;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records and queries administrative audit logs while strictly verifying ADMIN authority.
 */
@Service
public class AdminAuditService {

	private static final int MAX_PAGE_SIZE = 50;

	private final AdminAuditLogRepository auditLogRepository;
	private final UserRepository userRepository;

	public AdminAuditService(
			AdminAuditLogRepository auditLogRepository,
			UserRepository userRepository
	) {
		this.auditLogRepository = auditLogRepository;
		this.userRepository = userRepository;
	}

	@Transactional(readOnly = true)
	public User requireActiveAdmin(String email) {
		if (email == null || email.isBlank()) {
			throw new InvalidCredentialsException("Administrator authentication required.");
		}
		return userRepository.findByEmailIgnoreCase(email.trim())
				.filter(user -> Boolean.TRUE.equals(user.getActive()) && user.getRole() == UserRole.ADMIN)
				.orElseThrow(() -> new InvalidCredentialsException("Administrator privileges required."));
	}

	@Transactional
	public void recordAction(
			User adminUser,
			String actionType,
			String targetEntity,
			Long targetEntityId,
			String metadataJson
	) {
		AdminAuditLog log = new AdminAuditLog();
		log.setAdminUser(adminUser);
		log.setActionType(actionType);
		log.setTargetEntity(targetEntity);
		log.setTargetEntityId(targetEntityId);
		log.setMetadataJson(metadataJson);
		auditLogRepository.save(log);
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminAuditLogResponse> getAuditLogs(
			String actionType,
			String targetEntity,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		String normalizedAction = (actionType != null && !actionType.isBlank()) ? actionType.trim() : null;
		String normalizedTarget = (targetEntity != null && !targetEntity.isBlank()) ? targetEntity.trim() : null;

		Page<AdminAuditLog> result = auditLogRepository.findFilteredLogs(
				normalizedAction,
				normalizedTarget,
				PageRequest.of(safePage, safeSize)
		);

		return new PagedResponse<>(
				result.getContent().stream().map(this::toResponse).toList(),
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	private AdminAuditLogResponse toResponse(AdminAuditLog log) {
		User admin = log.getAdminUser();
		return new AdminAuditLogResponse(
				log.getId(),
				admin != null ? admin.getId() : null,
				admin != null ? admin.getUsername() : "admin",
				log.getActionType(),
				log.getTargetEntity(),
				log.getTargetEntityId(),
				log.getMetadataJson(),
				log.getCreatedAt()
		);
	}
}
