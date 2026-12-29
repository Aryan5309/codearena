package com.codearena.repository;

import com.codearena.entity.XpTransaction;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA repository for immutable {@link XpTransaction} ledger entries.
 */
public interface XpTransactionRepository extends JpaRepository<XpTransaction, Long> {

	boolean existsByUserIdAndSourceTypeAndSourceRefId(Long userId, String sourceType, Long sourceRefId);

	@Query("SELECT COALESCE(SUM(x.xpAmount), 0) FROM XpTransaction x WHERE x.user.id = :userId")
	int sumXpByUserId(@Param("userId") Long userId);

	@Query("SELECT x.sourceRefId FROM XpTransaction x WHERE x.user.id = :userId AND x.sourceType = :sourceType")
	Set<Long> findSourceRefIdsByUserIdAndSourceType(
			@Param("userId") Long userId,
			@Param("sourceType") String sourceType
	);

	@Query("""
			SELECT x FROM XpTransaction x
			LEFT JOIN FETCH x.subject s
			WHERE x.user.id = :userId
			  AND (:activityType IS NULL OR x.activityType = :activityType)
			  AND (:subjectSlug IS NULL OR (s IS NOT NULL AND LOWER(s.slug) = LOWER(:subjectSlug)))
			  AND (:fromTs IS NULL OR x.createdAt >= :fromTs)
			  AND (:toTs IS NULL OR x.createdAt <= :toTs)
			ORDER BY x.createdAt DESC, x.id DESC
			""")
	List<XpTransaction> findFilteredForUser(
			@Param("userId") Long userId,
			@Param("activityType") String activityType,
			@Param("subjectSlug") String subjectSlug,
			@Param("fromTs") Instant fromTs,
			@Param("toTs") Instant toTs,
			Pageable pageable
	);

	@Query("SELECT MAX(x.createdAt) FROM XpTransaction x WHERE x.user.id = :userId")
	Instant findLatestCreatedAtByUserId(@Param("userId") Long userId);

	@Query("SELECT COUNT(x) FROM XpTransaction x WHERE x.user.id = :userId")
	long countByUserId(@Param("userId") Long userId);
}
