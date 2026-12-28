package com.codearena.repository;

import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import jakarta.persistence.LockModeType;
import java.util.List;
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

	long countByActiveTrue();

	long countByRoleAndActiveTrue(UserRole role);

	@Query("SELECT COALESCE(SUM(u.totalXp), 0) FROM User u")
	long sumTotalXp();

	List<User> findTop5ByOrderByCreatedAtDescIdDesc();

	List<User> findByActiveTrue();

	List<User> findByRoleAndActiveTrue(UserRole role);

	@Query("""
			SELECT DISTINCT s.user.id
			FROM Submission s
			JOIN s.problem p
			JOIN p.subject sub
			WHERE sub.slug = :subjectSlug AND s.user.active = true
			""")
	List<Long> findActiveUserIdsWithSubmissionsInSubject(@Param("subjectSlug") String subjectSlug);

	@Query(
			value = """
					SELECT u FROM User u
					WHERE (:search IS NULL
						OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%')))
					  AND (:active IS NULL OR u.active = :active)
					  AND (:role IS NULL OR u.role = :role)
					ORDER BY u.createdAt DESC, u.id DESC
					""",
			countQuery = """
					SELECT COUNT(u) FROM User u
					WHERE (:search IS NULL
						OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%'))
						OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%')))
					  AND (:active IS NULL OR u.active = :active)
					  AND (:role IS NULL OR u.role = :role)
					"""
	)
	Page<User> searchAdminUsers(
			@Param("search") String search,
			@Param("active") Boolean active,
			@Param("role") UserRole role,
			Pageable pageable
	);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT u FROM User u WHERE u.id = :id AND u.active = true")
	Optional<User> findActiveByIdForUpdate(@Param("id") Long id);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT u FROM User u WHERE u.role = :role AND u.active = true")
	List<User> findActiveByRoleForUpdate(@Param("role") UserRole role);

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
