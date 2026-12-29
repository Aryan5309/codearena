package com.codearena.service;

import com.codearena.entity.Problem;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemHintUsage;
import com.codearena.entity.UserProblemSolve;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserProblemHintUsageRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.HintXpRewardPolicy.RewardCalculation;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import java.math.BigDecimal;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists evaluated submissions and awards first-solve XP atomically inside a single database transaction.
 * Uses pessimistic locking on the student account to avoid concurrent duplicate XP without leaving
 * the Hibernate transaction in a rollback-only state.
 */
@Service
public class SubmissionPersistenceService {

	private final SubmissionRepository submissionRepository;
	private final UserProblemSolveRepository userProblemSolveRepository;
	private final UserRepository userRepository;
	private XpLedgerService xpLedgerService;
	private UserProblemHintUsageRepository hintUsageRepository;

	public SubmissionPersistenceService(
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository userProblemSolveRepository,
			UserRepository userRepository
	) {
		this.submissionRepository = submissionRepository;
		this.userProblemSolveRepository = userProblemSolveRepository;
		this.userRepository = userRepository;
	}

	@Autowired(required = false)
	public void setXpLedgerService(XpLedgerService xpLedgerService) {
		this.xpLedgerService = xpLedgerService;
	}

	@Autowired(required = false)
	public void setHintUsageRepository(UserProblemHintUsageRepository hintUsageRepository) {
		this.hintUsageRepository = hintUsageRepository;
	}

	@Transactional
	public PersistedSubmissionOutcome recordEvaluatedSubmission(
			User user,
			Problem problem,
			ExecutionLanguage language,
			String sourceCode,
			ExecutionResult executionResult
	) {
		SubmissionVerdict verdict = executionResult.overallVerdict();
		if (verdict != SubmissionVerdict.ACCEPTED) {
			Submission failedSubmission = buildSubmission(user, problem, language, sourceCode, executionResult, 0);
			Submission saved = submissionRepository.save(failedSubmission);
			return new PersistedSubmissionOutcome(saved, 0, false);
		}

		User lockedUser = userRepository.findActiveByIdForUpdate(user.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));

		boolean alreadySolved = userProblemSolveRepository
				.existsByUserIdAndProblemId(lockedUser.getId(), problem.getId());

		UserProblemHintUsage hintUsage = (hintUsageRepository != null && !alreadySolved)
				? hintUsageRepository.findByUserIdAndProblemId(lockedUser.getId(), problem.getId()).orElse(null)
				: null;
		int hintsUsed = (hintUsage != null && hintUsage.getRevealedCount() != null)
				? hintUsage.getRevealedCount()
				: 0;
		RewardCalculation reward = HintXpRewardPolicy.calculate(problem.getXpReward(), hintsUsed);

		int xpAwarded = alreadySolved ? 0 : reward.awardedXp();

		Submission acceptedSubmission = buildSubmission(
				lockedUser,
				problem,
				language,
				sourceCode,
				executionResult,
				xpAwarded
		);
		Submission savedSubmission = submissionRepository.save(acceptedSubmission);

		if (!alreadySolved) {
			UserProblemSolve solve = new UserProblemSolve();
			solve.setUser(lockedUser);
			solve.setProblem(problem);
			solve.setAcceptedSubmission(savedSubmission);
			solve.setXpAwarded(xpAwarded);
			solve.setOriginalXp(reward.originalXp());
			solve.setHintsUsed(reward.hintsUsed());
			solve.setXpMultiplier(reward.multiplier());
			solve.setRewardPolicyVersion(reward.policyVersion());
			UserProblemSolve savedSolve = userProblemSolveRepository.saveAndFlush(solve);

			if (hintUsage != null && hintUsageRepository != null) {
				hintUsage.setSolvedSubmissionId(savedSubmission.getId());
				hintUsage.setSolveXpAwarded(xpAwarded);
				hintUsage.setUpdatedAt(Instant.now());
				hintUsageRepository.saveAndFlush(hintUsage);
			}

			if (xpAwarded > 0) {
				if (xpLedgerService != null) {
					xpLedgerService.recordSolveXp(
							lockedUser,
							problem.getSubject(),
							XpLedgerService.ACTIVITY_CODING_SOLVE,
							XpLedgerService.SOURCE_PROBLEM_SOLVE,
							savedSolve.getId(),
							"SUBMISSION",
							savedSubmission.getId(),
							problem.getSlug(),
							problem.getTitle(),
							xpAwarded,
							reward.originalXp(),
							reward.hintsUsed(),
							reward.multiplier(),
							reward.policyVersion(),
							HintXpRewardPolicy.buildLedgerReason(problem.getTitle(), reward),
							savedSolve.getSolvedAt() != null ? savedSolve.getSolvedAt() : Instant.now()
					);
				}
				userRepository.incrementTotalXp(lockedUser.getId(), xpAwarded);
			}
			return new PersistedSubmissionOutcome(
					savedSubmission,
					xpAwarded,
					true,
					reward.originalXp(),
					reward.hintsUsed(),
					reward.multiplier(),
					reward.policyVersion()
			);
		}

		return new PersistedSubmissionOutcome(savedSubmission, 0, false);
	}

	private Submission buildSubmission(
			User user,
			Problem problem,
			ExecutionLanguage language,
			String sourceCode,
			ExecutionResult executionResult,
			int xpAwarded
	) {
		Submission submission = new Submission();
		submission.setUser(user);
		submission.setProblem(problem);
		submission.setLanguage(language.getKey());
		submission.setSourceCode(sourceCode);
		submission.setVerdict(executionResult.overallVerdict());
		submission.setExecutionTimeMs(executionResult.executionTimeMs());
		submission.setMemoryUsedKb(executionResult.memoryUsedKb());
		submission.setXpAwarded(xpAwarded);
		return submission;
	}

	public record PersistedSubmissionOutcome(
			Submission submission,
			int xpAwarded,
			boolean newlySolved,
			Integer originalXp,
			Integer hintsUsed,
			BigDecimal xpMultiplier,
			String rewardPolicyVersion
	) {
		public PersistedSubmissionOutcome(Submission submission, int xpAwarded, boolean newlySolved) {
			this(submission, xpAwarded, newlySolved, null, null, null, null);
		}
	}
}
