package com.codearena.service;

import com.codearena.dto.ProblemHintDtos.ProblemHintItemResponse;
import com.codearena.dto.ProblemHintDtos.ProblemHintsStatusResponse;
import com.codearena.entity.Problem;
import com.codearena.entity.ProblemHint;
import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemHintUsage;
import com.codearena.entity.UserProblemSolve;
import com.codearena.exception.HintUnlockSequenceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemHintRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.UserProblemHintUsageRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.HintXpRewardPolicy.RewardCalculation;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages progressive 3-tier problem hints and persistent per-(user, problem) unlock tracking.
 *
 * <p>Security invariants:
 * <ul>
 *   <li>Unrevealed hint text and IDs are never returned to clients.</li>
 *   <li>Sequential unlocking (1 -> 2 -> 3) is strictly enforced server-side.</li>
 *   <li>Concurrent reveal requests serialize on a pessimistic lock of the user row so state
 *       transitions cannot skip or duplicate hint counts.</li>
 *   <li>Revealing the same hint repeatedly is idempotent and never inflates {@code revealedCount}.</li>
 *   <li>Opening or refreshing hints never deducts XP or alters historical solve rewards.</li>
 * </ul>
 */
@Service
public class ProblemHintService {

	private final ProblemRepository problemRepository;
	private final ProblemHintRepository problemHintRepository;
	private final UserProblemHintUsageRepository hintUsageRepository;
	private final UserProblemSolveRepository solveRepository;
	private final UserRepository userRepository;
	private final ObjectMapper objectMapper;

	@Autowired
	public ProblemHintService(
			ProblemRepository problemRepository,
			ProblemHintRepository problemHintRepository,
			UserProblemHintUsageRepository hintUsageRepository,
			UserProblemSolveRepository solveRepository,
			UserRepository userRepository,
			ObjectMapper objectMapper
	) {
		this.problemRepository = problemRepository;
		this.problemHintRepository = problemHintRepository;
		this.hintUsageRepository = hintUsageRepository;
		this.solveRepository = solveRepository;
		this.userRepository = userRepository;
		this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
	}

	@Transactional(readOnly = true)
	public ProblemHintsStatusResponse getHintStatus(String problemSlug, String authenticatedEmail) {
		User user = requireActiveUser(authenticatedEmail);
		Problem problem = requirePublishedProblem(problemSlug);

		List<ProblemHint> orderedHints = problemHintRepository.findByProblemIdOrderByHintOrderAsc(problem.getId());
		UserProblemHintUsage usage = hintUsageRepository.findByUserIdAndProblemId(user.getId(), problem.getId())
				.orElse(null);
		UserProblemSolve solve = solveRepository.findByUserIdAndProblemId(user.getId(), problem.getId())
				.orElse(null);

		return buildStatusResponse(problem, orderedHints, usage, solve);
	}

	@Transactional
	public ProblemHintsStatusResponse revealHint(String problemSlug, int hintOrder, String authenticatedEmail) {
		if (hintOrder < 1 || hintOrder > HintXpRewardPolicy.MAX_HINTS) {
			throw new IllegalArgumentException("Hint order must be 1, 2, or 3.");
		}

		User foundUser = requireActiveUser(authenticatedEmail);
		// Serialize concurrent hint reveals for the same user (matching SubmissionPersistenceService)
		User lockedUser = userRepository.findActiveByIdForUpdate(foundUser.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
		Problem problem = requirePublishedProblem(problemSlug);

		List<ProblemHint> orderedHints = problemHintRepository.findByProblemIdOrderByHintOrderAsc(problem.getId());
		ProblemHint targetHint = orderedHints.stream()
				.filter(h -> h.getHintOrder() != null && h.getHintOrder() == hintOrder)
				.findFirst()
				.orElseThrow(() -> new ResourceNotFoundException(
						"Hint " + hintOrder + " is not available for problem: " + problemSlug
				));

		UserProblemHintUsage usage = hintUsageRepository.findByUserIdAndProblemId(lockedUser.getId(), problem.getId())
				.orElse(null);
		int currentCount = usage != null && usage.getRevealedCount() != null ? usage.getRevealedCount() : 0;

		// Idempotent re-reveal: already unlocked hint does not inflate count or overwrite timestamps.
		if (hintOrder <= currentCount) {
			UserProblemSolve solve = solveRepository.findByUserIdAndProblemId(lockedUser.getId(), problem.getId())
					.orElse(null);
			return buildStatusResponse(problem, orderedHints, usage, solve);
		}

		// Anti-bypass: enforce strict 1 -> 2 -> 3 progression on the backend.
		int expectedNext = currentCount + 1;
		if (hintOrder > expectedNext) {
			throw new HintUnlockSequenceException(
					"Reveal Hint " + expectedNext + " before unlocking Hint " + hintOrder + "."
			);
		}

		Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
		if (usage == null) {
			usage = new UserProblemHintUsage();
			usage.setUser(lockedUser);
			usage.setProblem(problem);
			usage.setRevealedCount(0);
			usage.setFirstRevealedAt(now);
		}

		List<RevealedHintRecord> records = new ArrayList<>(parseRevealedRecords(usage.getRevealedHintsJson()));
		records.add(new RevealedHintRecord(hintOrder, targetHint.getId(), now.toString()));

		usage.setRevealedCount(hintOrder);
		usage.setRevealedHintsJson(serializeRevealedRecords(records));
		if (usage.getFirstRevealedAt() == null) {
			usage.setFirstRevealedAt(now);
		}
		usage.setLatestRevealedAt(now);
		usage.setUpdatedAt(now);

		UserProblemHintUsage savedUsage = hintUsageRepository.saveAndFlush(usage);
		UserProblemSolve solve = solveRepository.findByUserIdAndProblemId(lockedUser.getId(), problem.getId())
				.orElse(null);

		return buildStatusResponse(problem, orderedHints, savedUsage, solve);
	}

	private ProblemHintsStatusResponse buildStatusResponse(
			Problem problem,
			List<ProblemHint> orderedHints,
			UserProblemHintUsage usage,
			UserProblemSolve solve
	) {
		int totalHints = orderedHints.size();
		int revealedCount = usage != null && usage.getRevealedCount() != null
				? Math.min(usage.getRevealedCount(), Math.max(totalHints, HintXpRewardPolicy.MAX_HINTS))
				: 0;
		int originalXp = Math.max(0, problem.getXpReward() != null ? problem.getXpReward() : 0);
		boolean alreadySolved = solve != null;
		Integer solvedXpAwarded = solve != null ? solve.getXpAwarded() : null;

		Map<Integer, Instant> revealedTimes = new HashMap<>();
		if (usage != null) {
			for (RevealedHintRecord rec : parseRevealedRecords(usage.getRevealedHintsJson())) {
				if (rec != null && rec.order() != null && rec.revealedAt() != null) {
					try {
						revealedTimes.put(rec.order(), Instant.parse(rec.revealedAt()));
					} catch (Exception ignored) {
						// ignore unparseable timestamp
					}
				}
			}
		}

		List<ProblemHintItemResponse> hintItems = new ArrayList<>(orderedHints.size());
		for (ProblemHint hint : orderedHints) {
			int order = hint.getHintOrder();
			boolean unlocked = order <= revealedCount;
			boolean canUnlock = !unlocked && order == revealedCount + 1;
			RewardCalculation tierReward = HintXpRewardPolicy.calculate(originalXp, order);
			hintItems.add(new ProblemHintItemResponse(
					unlocked ? hint.getId() : null,
					order,
					hint.getHintType(),
					unlocked ? hint.getTitle() : null,
					unlocked ? hint.getContent() : null,
					unlocked,
					canUnlock,
					unlocked ? revealedTimes.get(order) : null,
					tierReward.multiplier(),
					tierReward.awardedXp()
			));
		}

		RewardCalculation currentCalc = HintXpRewardPolicy.calculate(originalXp, revealedCount);
		Integer nextUnlock = (revealedCount < totalHints && revealedCount < HintXpRewardPolicy.MAX_HINTS)
				? revealedCount + 1
				: null;

		return new ProblemHintsStatusResponse(
				problem.getSlug(),
				totalHints,
				revealedCount,
				alreadySolved,
				solvedXpAwarded,
				originalXp,
				nextUnlock,
				currentCalc.multiplier(),
				currentCalc.percent(),
				currentCalc.awardedXp(),
				currentCalc.policyVersion(),
				usage != null ? usage.getFirstRevealedAt() : null,
				usage != null ? usage.getLatestRevealedAt() : null,
				List.copyOf(hintItems)
		);
	}

	private List<RevealedHintRecord> parseRevealedRecords(String json) {
		if (json == null || json.isBlank()) {
			return List.of();
		}
		try {
			return objectMapper.readValue(json, new TypeReference<List<RevealedHintRecord>>() {});
		} catch (Exception ex) {
			return List.of();
		}
	}

	private String serializeRevealedRecords(List<RevealedHintRecord> records) {
		try {
			String json = objectMapper.writeValueAsString(records);
			return json.length() <= 500 ? json : json.substring(0, 500);
		} catch (Exception ex) {
			return "[]";
		}
	}

	private User requireActiveUser(String authenticatedEmail) {
		if (authenticatedEmail == null || authenticatedEmail.isBlank()) {
			throw new ResourceNotFoundException("Authenticated student profile not found.");
		}
		return userRepository.findByEmailIgnoreCase(authenticatedEmail)
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));
	}

	private Problem requirePublishedProblem(String slug) {
		Problem problem = problemRepository.findBySlugAndPublishedTrue(slug)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found: " + slug));
		Subject subject = problem.getSubject();
		if (subject == null || !subject.isAvailableToStudents()
				|| (problem.getTopic() != null && !Boolean.TRUE.equals(problem.getTopic().getPublished()))) {
			throw new ResourceNotFoundException("Problem not found: " + slug);
		}
		return problem;
	}

	public record RevealedHintRecord(Integer order, Long hintId, String revealedAt) {
	}
}
