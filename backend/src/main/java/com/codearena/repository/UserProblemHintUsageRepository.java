package com.codearena.repository;

import com.codearena.entity.UserProblemHintUsage;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for persistent per-(user, problem) hint unlock tracking.
 */
public interface UserProblemHintUsageRepository extends JpaRepository<UserProblemHintUsage, Long> {

	Optional<UserProblemHintUsage> findByUserIdAndProblemId(Long userId, Long problemId);

	@Query("SELECT COALESCE(u.revealedCount, 0) FROM UserProblemHintUsage u WHERE u.user.id = :userId AND u.problem.id = :problemId")
	Optional<Integer> findRevealedCountByUserIdAndProblemId(
			@Param("userId") Long userId,
			@Param("problemId") Long problemId
	);
}
