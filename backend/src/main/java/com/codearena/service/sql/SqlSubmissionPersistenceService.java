package com.codearena.service.sql;

import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlSubmission;
import com.codearena.entity.SqlSubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserSqlSolve;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SqlSubmissionRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import com.codearena.service.DbConflictRetry;
import com.codearena.service.XpLedgerService;
import java.time.Instant;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Persists graded SQL submissions and enforces first-correct-solve XP awards atomically.
 * Mirrors Stage 18.1.1 H1/H2 reliability rules:
 * <ul>
 *   <li>Executes inside a fresh {@code REQUIRES_NEW} transaction per {@link DbConflictRetry} attempt.</li>
 *   <li>Pessimistically locks the student's {@code users} row before checking {@code user_sql_solves}.</li>
 *   <li>Never clears the Hibernate persistence context mid-transaction.</li>
 *   <li>Awards XP strictly for verified {@link SqlSubmissionVerdict#ACCEPTED} first solves only.</li>
 * </ul>
 */
@Service
public class SqlSubmissionPersistenceService {

	public record PersistedSqlOutcome(SqlSubmission submission, int xpAwarded, boolean newlySolved) {
	}

	private final SqlSubmissionRepository submissionRepository;
	private final UserSqlSolveRepository solveRepository;
	private final UserRepository userRepository;
	private final TransactionTemplate writeTx;
	private XpLedgerService xpLedgerService;

	@Autowired(required = false)
	public void setXpLedgerService(XpLedgerService xpLedgerService) {
		this.xpLedgerService = xpLedgerService;
	}

	public SqlSubmissionPersistenceService(
			SqlSubmissionRepository submissionRepository,
			UserSqlSolveRepository solveRepository,
			UserRepository userRepository,
			PlatformTransactionManager transactionManager
	) {
		this.submissionRepository = submissionRepository;
		this.solveRepository = solveRepository;
		this.userRepository = userRepository;
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public PersistedSqlOutcome recordEvaluatedSubmission(
			Long userId,
			SqlChallenge challenge,
			String queryText,
			SqlSubmissionVerdict verdict,
			int passedCount,
			int totalCount,
			Integer failedCaseOrder,
			Integer executionTimeMs,
			String sanitizedErrorMessage
	) {
		Objects.requireNonNull(userId, "userId must not be null.");
		Objects.requireNonNull(challenge, "challenge must not be null.");
		Objects.requireNonNull(verdict, "verdict must not be null.");

		if (passedCount < 0 || totalCount < 0) {
			throw new IllegalArgumentException("Submission test counts must be non-negative.");
		}
		if (verdict == SqlSubmissionVerdict.ACCEPTED && (totalCount == 0 || passedCount != totalCount)) {
			throw new IllegalArgumentException(
					"ACCEPTED verdict requires at least one verified test case with all tests passed."
			);
		}

		return DbConflictRetry.execute(() -> writeTx.execute(status -> {
			if (verdict != SqlSubmissionVerdict.ACCEPTED) {
				User userRef = userRepository.findById(userId)
						.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
				SqlSubmission failed = buildSubmission(
						userRef, challenge, queryText, verdict,
						passedCount, totalCount, failedCaseOrder, executionTimeMs, sanitizedErrorMessage, 0
				);
				SqlSubmission saved = submissionRepository.saveAndFlush(failed);
				return new PersistedSqlOutcome(saved, 0, false);
			}

			User lockedUser = userRepository.findActiveByIdForUpdate(userId)
					.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));

			boolean alreadySolved = solveRepository.existsByUserIdAndChallengeId(lockedUser.getId(), challenge.getId());
			int xpAwarded = alreadySolved
					? 0
					: Math.max(0, challenge.getXpReward() != null ? challenge.getXpReward() : 0);

			SqlSubmission accepted = buildSubmission(
					lockedUser, challenge, queryText, SqlSubmissionVerdict.ACCEPTED,
					passedCount, totalCount, null, executionTimeMs, null, xpAwarded
			);
			SqlSubmission savedSubmission = submissionRepository.saveAndFlush(accepted);

			if (!alreadySolved) {
				UserSqlSolve solve = new UserSqlSolve();
				solve.setUser(lockedUser);
				solve.setChallenge(challenge);
				solve.setAcceptedSubmission(savedSubmission);
				solve.setXpAwarded(xpAwarded);
				solve.setSolvedAt(Instant.now());
				UserSqlSolve savedSolve = solveRepository.saveAndFlush(solve);

				if (xpAwarded > 0) {
					if (xpLedgerService != null) {
						xpLedgerService.recordSolveXp(
								lockedUser,
								challenge.getSubject(),
								XpLedgerService.ACTIVITY_SQL_SOLVE,
								XpLedgerService.SOURCE_SQL_SOLVE,
								savedSolve.getId(),
								"SQL_SUBMISSION",
								savedSubmission.getId(),
								challenge.getSlug(),
								challenge.getTitle(),
								xpAwarded,
								"First accepted SQL solution for " + challenge.getTitle(),
								savedSolve.getSolvedAt()
						);
					}
					int currentXp = lockedUser.getTotalXp() != null ? lockedUser.getTotalXp() : 0;
					lockedUser.setTotalXp(currentXp + xpAwarded);
					userRepository.saveAndFlush(lockedUser);
				}
			}

			return new PersistedSqlOutcome(savedSubmission, xpAwarded, !alreadySolved);
		}));
	}

	private SqlSubmission buildSubmission(
			User user,
			SqlChallenge challenge,
			String queryText,
			SqlSubmissionVerdict verdict,
			int passedCount,
			int totalCount,
			Integer failedCaseOrder,
			Integer executionTimeMs,
			String errorMessage,
			int xpAwarded
	) {
		SqlSubmission submission = new SqlSubmission();
		submission.setUser(user);
		submission.setChallenge(challenge);
		submission.setQueryText(queryText != null ? queryText : "");
		submission.setVerdict(verdict);
		submission.setPassedCount(passedCount);
		submission.setTotalCount(totalCount);
		submission.setFailedCaseOrder(failedCaseOrder);
		submission.setExecutionTimeMs(executionTimeMs);
		submission.setErrorMessage(truncate(errorMessage, 500));
		submission.setXpAwarded(xpAwarded);
		return submission;
	}

	private String truncate(String value, int maxLen) {
		if (value == null) return null;
		String trimmed = value.trim();
		if (trimmed.isEmpty()) return null;
		return trimmed.length() <= maxLen ? trimmed : trimmed.substring(0, maxLen);
	}
}
