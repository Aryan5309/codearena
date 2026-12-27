package com.codearena.repository;

import com.codearena.entity.AdminAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link AdminAuditLog} records.
 */
public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLog, Long> {

	@Query(
			value = """
					SELECT l FROM AdminAuditLog l
					JOIN FETCH l.adminUser a
					WHERE (:actionType IS NULL OR LOWER(l.actionType) = LOWER(:actionType))
					  AND (:targetEntity IS NULL OR LOWER(l.targetEntity) = LOWER(:targetEntity))
					ORDER BY l.createdAt DESC, l.id DESC
					""",
			countQuery = """
					SELECT COUNT(l) FROM AdminAuditLog l
					WHERE (:actionType IS NULL OR LOWER(l.actionType) = LOWER(:actionType))
					  AND (:targetEntity IS NULL OR LOWER(l.targetEntity) = LOWER(:targetEntity))
					"""
	)
	Page<AdminAuditLog> findFilteredLogs(
			@Param("actionType") String actionType,
			@Param("targetEntity") String targetEntity,
			Pageable pageable
	);
}
