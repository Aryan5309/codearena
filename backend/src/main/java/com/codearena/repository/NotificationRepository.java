package com.codearena.repository;

import com.codearena.entity.Notification;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for persistent student {@link Notification} records.
 */
public interface NotificationRepository extends JpaRepository<Notification, Long> {

	Page<Notification> findByUserIdOrderByCreatedAtDescIdDesc(Long userId, Pageable pageable);

	Page<Notification> findByUserIdAndReadOrderByCreatedAtDescIdDesc(
			Long userId,
			boolean read,
			Pageable pageable
	);

	long countByUserIdAndReadFalse(Long userId);

	Optional<Notification> findByIdAndUserId(Long id, Long userId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE Notification n
			SET n.read = true, n.readAt = :readAt
			WHERE n.user.id = :userId AND n.read = false
			""")
	int markAllAsReadByUserId(@Param("userId") Long userId, @Param("readAt") Instant readAt);

	@Query("SELECT n.user.id FROM Notification n WHERE n.eventKey = :eventKey")
	List<Long> findUserIdsByEventKey(@Param("eventKey") String eventKey);

	long countByReadFalse();

	List<Notification> findTop10ByOrderByCreatedAtDescIdDesc();
}
