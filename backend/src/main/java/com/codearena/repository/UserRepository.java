package com.codearena.repository;

import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for {@link User} accounts.
 */
public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByEmailIgnoreCase(String email);

	boolean existsByEmailIgnoreCase(String email);

	boolean existsByUsernameIgnoreCase(String username);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT u FROM User u WHERE u.id = :id AND u.active = true")
	Optional<User> findActiveByIdForUpdate(@Param("id") Long id);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("UPDATE User u SET u.totalXp = u.totalXp + :xpDelta WHERE u.id = :id")
	int incrementTotalXp(@Param("id") Long id, @Param("xpDelta") int xpDelta);

	@Query(
			value = """
					SELECT new com.codearena.repository.LeaderboardUserProjection(
						u.id, u.username, u.fullName, u.totalXp
					)
					FROM User u
					WHERE u.role = :role AND u.active = true
					ORDER BY u.totalXp DESC, u.createdAt ASC, u.id ASC
					""",
			countQuery = "SELECT COUNT(u) FROM User u WHERE u.role = :role AND u.active = true"
	)
	Page<LeaderboardUserProjection> findActiveStudentsForLeaderboard(
			@Param("role") UserRole role,
			Pageable pageable
	);

	long countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole role, Integer totalXp);
}
