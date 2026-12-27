package com.codearena.repository;

import com.codearena.entity.SubmissionJob;
import com.codearena.entity.SubmissionJobStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Data access for durable {@link SubmissionJob} records using TiDB/MySQL-compatible
 * atomic conditional UPDATE statements (no reliance on H2-only semantics).
 */
public interface SubmissionJobRepository extends JpaRepository<SubmissionJob, Long> {

	Optional<SubmissionJob> findByUserIdAndIdempotencyKey(Long userId, String idempotencyKey);

	@Query("""
			SELECT j FROM SubmissionJob j
			JOIN FETCH j.problem p
			WHERE j.id = :jobId AND j.user.id = :userId
			""")
	Optional<SubmissionJob> findOwnedById(@Param("jobId") Long jobId, @Param("userId") Long userId);

	@Query("""
			SELECT j FROM SubmissionJob j
			JOIN FETCH j.problem p
			WHERE j.user.id = :userId AND p.id = :problemId AND j.status IN :statuses
			ORDER BY j.createdAt DESC, j.id DESC
			""")
	List<SubmissionJob> findByUserIdAndProblemIdAndStatusIn(
			@Param("userId") Long userId,
			@Param("problemId") Long problemId,
			@Param("statuses") Collection<SubmissionJobStatus> statuses
	);

	long countByUserIdAndStatusIn(Long userId, Collection<SubmissionJobStatus> statuses);

	@Query("""
			SELECT COUNT(j) FROM SubmissionJob j
			WHERE j.status = com.codearena.entity.SubmissionJobStatus.QUEUED
			  AND j.id <= :jobId
			""")
	long countQueuePosition(@Param("jobId") Long jobId);

	@Query("""
			SELECT j.id FROM SubmissionJob j
			WHERE j.status = com.codearena.entity.SubmissionJobStatus.QUEUED
			  AND (j.nextAttemptAt IS NULL OR j.nextAttemptAt <= :now)
			ORDER BY j.id ASC
			""")
	List<Long> findClaimableJobIds(@Param("now") Instant now, Pageable pageable);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.RUNNING,
			    j.leaseOwner = :owner,
			    j.leaseToken = :leaseToken,
			    j.leaseExpiresAt = :leaseExpiresAt,
			    j.startedAt = :now,
			    j.attemptCount = j.attemptCount + 1
			WHERE j.id = :jobId
			  AND j.status = com.codearena.entity.SubmissionJobStatus.QUEUED
			  AND (j.nextAttemptAt IS NULL OR j.nextAttemptAt <= :now)
			""")
	int claimQueuedJob(
			@Param("jobId") Long jobId,
			@Param("owner") String owner,
			@Param("leaseToken") String leaseToken,
			@Param("now") Instant now,
			@Param("leaseExpiresAt") Instant leaseExpiresAt
	);

	@Query("""
			SELECT j FROM SubmissionJob j
			JOIN FETCH j.user u
			JOIN FETCH j.problem p
			WHERE j.id = :jobId
			""")
	Optional<SubmissionJob> findByIdWithUserAndProblem(@Param("jobId") Long jobId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT j FROM SubmissionJob j WHERE j.id = :jobId")
	Optional<SubmissionJob> findByIdForUpdate(@Param("jobId") Long jobId);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.leaseExpiresAt = :newLeaseExpiresAt
			WHERE j.id = :jobId
			  AND j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseToken = :leaseToken
			  AND j.leaseExpiresAt > :now
			""")
	int renewRunningJobLease(
			@Param("jobId") Long jobId,
			@Param("leaseToken") String leaseToken,
			@Param("now") Instant now,
			@Param("newLeaseExpiresAt") Instant newLeaseExpiresAt
	);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.QUEUED,
			    j.leaseOwner = NULL,
			    j.leaseToken = NULL,
			    j.leaseExpiresAt = NULL,
			    j.nextAttemptAt = :now,
			    j.errorMessage = 'Execution interrupted; automatically re-queued for retry.'
			WHERE j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseExpiresAt IS NOT NULL
			  AND j.leaseExpiresAt < :now
			  AND j.attemptCount < j.maxAttempts
			""")
	int recoverExpiredLeasesToQueue(@Param("now") Instant now);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.EXECUTION_UNAVAILABLE,
			    j.leaseOwner = NULL,
			    j.leaseToken = NULL,
			    j.leaseExpiresAt = NULL,
			    j.completedAt = :now,
			    j.errorMessage = 'Code execution could not be completed after multiple attempts. Please resubmit.'
			WHERE j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseExpiresAt IS NOT NULL
			  AND j.leaseExpiresAt < :now
			  AND j.attemptCount >= j.maxAttempts
			""")
	int failExpiredLeasesBeyondMaxAttempts(@Param("now") Instant now);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.QUEUED,
			    j.leaseOwner = NULL,
			    j.leaseToken = NULL,
			    j.leaseExpiresAt = NULL,
			    j.nextAttemptAt = :nextAttemptAt,
			    j.errorMessage = :errorMessage
			WHERE j.id = :jobId
			  AND j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseToken = :leaseToken
			""")
	int rescheduleRunningJob(
			@Param("jobId") Long jobId,
			@Param("leaseToken") String leaseToken,
			@Param("nextAttemptAt") Instant nextAttemptAt,
			@Param("errorMessage") String errorMessage
	);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.QUEUED,
			    j.leaseOwner = NULL,
			    j.leaseToken = NULL,
			    j.leaseExpiresAt = NULL,
			    j.attemptCount = CASE WHEN j.attemptCount > 0 THEN j.attemptCount - 1 ELSE 0 END,
			    j.rateLimitRetries = j.rateLimitRetries + 1,
			    j.nextAttemptAt = :nextAttemptAt,
			    j.errorMessage = :errorMessage
			WHERE j.id = :jobId
			  AND j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseToken = :leaseToken
			""")
	int rescheduleRateLimitedJob(
			@Param("jobId") Long jobId,
			@Param("leaseToken") String leaseToken,
			@Param("nextAttemptAt") Instant nextAttemptAt,
			@Param("errorMessage") String errorMessage
	);

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("""
			UPDATE SubmissionJob j
			SET j.status = com.codearena.entity.SubmissionJobStatus.EXECUTION_UNAVAILABLE,
			    j.leaseOwner = NULL,
			    j.leaseToken = NULL,
			    j.leaseExpiresAt = NULL,
			    j.completedAt = :now,
			    j.errorMessage = :errorMessage
			WHERE j.id = :jobId
			  AND j.status = com.codearena.entity.SubmissionJobStatus.RUNNING
			  AND j.leaseToken = :leaseToken
			""")
	int markRunningJobUnavailable(
			@Param("jobId") Long jobId,
			@Param("leaseToken") String leaseToken,
			@Param("now") Instant now,
			@Param("errorMessage") String errorMessage
	);
}
