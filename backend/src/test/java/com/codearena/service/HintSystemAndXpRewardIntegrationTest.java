package com.codearena.service;

import com.codearena.dto.AdminProblemDetailResponse;
import com.codearena.dto.AdminProblemHintDto;
import com.codearena.dto.AdminProblemRequest;
import com.codearena.dto.AdminTestCaseRequest;
import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemHintDtos.ProblemHintsStatusResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemHintUsage;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.entity.XpTransaction;
import com.codearena.exception.HintUnlockSequenceException;
import com.codearena.repository.ProblemHintRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.UserProblemHintUsageRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.XpTransactionRepository;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		ProblemHintService.class,
		ProblemService.class,
		SubmissionPersistenceService.class,
		XpLedgerService.class,
		AdminAuditService.class,
		NotificationService.class,
		AdminProblemService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_hint_xp_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
})
class HintSystemAndXpRewardIntegrationTest {

	@Autowired
	private ProblemHintService hintService;

	@Autowired
	private ProblemService problemService;

	@Autowired
	private SubmissionPersistenceService persistenceService;

	@Autowired
	private AdminProblemService adminProblemService;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private ProblemHintRepository problemHintRepository;

	@Autowired
	private UserProblemHintUsageRepository hintUsageRepository;

	@Autowired
	private UserProblemSolveRepository solveRepository;

	@Autowired
	private XpTransactionRepository xpTransactionRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private UserRepository userRepository;

	private User admin;
	private User studentZero;
	private User studentOne;
	private User studentTwo;
	private User studentThree;

	@BeforeEach
	void setupUsers() {
		admin = ensureUser("hint-admin@codearena.local", "hint_admin", UserRole.ADMIN);
		studentZero = ensureUser("hint-u0@codearena.local", "hint_u0", UserRole.STUDENT);
		studentOne = ensureUser("hint-u1@codearena.local", "hint_u1", UserRole.STUDENT);
		studentTwo = ensureUser("hint-u2@codearena.local", "hint_u2", UserRole.STUDENT);
		studentThree = ensureUser("hint-u3@codearena.local", "hint_u3", UserRole.STUDENT);
	}

	@Test
	void v18SeedsThreeOrderedProgressiveHintsForAllTenV3ProblemsAndPublicDetailHidesHintText() {
		List<String> v3Slugs = List.of(
				"two-sum", "reverse-an-array", "maximum-subarray-sum", "valid-parentheses", "binary-search",
				"hello-java", "reverse-a-string", "palindrome-check", "find-duplicate-elements", "student-marks-calculator"
		);

		for (String slug : v3Slugs) {
			Problem p = problemRepository.findBySlugAndPublishedTrue(slug).orElseThrow();
			assertThat(problemHintRepository.countByProblemId(p.getId()))
					.as("Expected 3 hints for V3 problem %s", slug)
					.isEqualTo(3L);

			ProblemDetailResponse detail = problemService.getPublishedProblemBySlug(slug);
			assertThat(detail.totalHintsCount()).isEqualTo(3);
		}
	}

	@Test
	void progressiveUnlockEnforcesSequenceIdempotencyPersistenceAndUserIsolation() {
		String slug = "hint-iso-test-problem";
		Problem problem = ensureTestProblem(slug, 20);

		// Initially 0 revealed, all content hidden
		ProblemHintsStatusResponse initial = hintService.getHintStatus(slug, studentOne.getEmail());
		assertThat(initial.revealedCount()).isZero();
		assertThat(initial.totalHints()).isEqualTo(3);
		assertThat(initial.currentPotentialXp()).isEqualTo(20);
		assertThat(initial.hints()).allSatisfy(h -> {
			assertThat(h.unlocked()).isFalse();
			assertThat(h.content()).isNull();
			assertThat(h.hintId()).isNull();
		});
		assertThat(initial.hints().get(0).canUnlock()).isTrue();
		assertThat(initial.hints().get(1).canUnlock()).isFalse();
		assertThat(initial.hints().get(2).canUnlock()).isFalse();

		// API bypass attempt: reveal Hint 2 or Hint 3 before Hint 1 -> rejected (409)
		assertThatThrownBy(() -> hintService.revealHint(slug, 2, studentOne.getEmail()))
				.isInstanceOf(HintUnlockSequenceException.class);
		assertThatThrownBy(() -> hintService.revealHint(slug, 3, studentOne.getEmail()))
				.isInstanceOf(HintUnlockSequenceException.class);

		// Reveal Hint 1
		ProblemHintsStatusResponse after1 = hintService.revealHint(slug, 1, studentOne.getEmail());
		assertThat(after1.revealedCount()).isEqualTo(1);
		assertThat(after1.currentPotentialXp()).isEqualTo(18);
		assertThat(after1.hints().get(0).unlocked()).isTrue();
		assertThat(after1.hints().get(0).content()).isNotBlank();
		assertThat(after1.hints().get(1).unlocked()).isFalse();
		assertThat(after1.hints().get(1).canUnlock()).isTrue();
		assertThat(after1.hints().get(1).content()).isNull();
		assertThat(after1.firstRevealedAt()).isNotNull();

		// Repeated reveal of Hint 1 is idempotent (count and timestamp preserved)
		ProblemHintsStatusResponse repeat1 = hintService.revealHint(slug, 1, studentOne.getEmail());
		assertThat(repeat1.revealedCount()).isEqualTo(1);
		assertThat(repeat1.firstRevealedAt())
				.isEqualTo(after1.firstRevealedAt());

		// Bypass Hint 3 when only Hint 1 is unlocked -> rejected
		assertThatThrownBy(() -> hintService.revealHint(slug, 3, studentOne.getEmail()))
				.isInstanceOf(HintUnlockSequenceException.class);

		// Refresh / re-fetch preserves state for studentOne
		ProblemHintsStatusResponse refreshed = hintService.getHintStatus(slug, studentOne.getEmail());
		assertThat(refreshed.revealedCount()).isEqualTo(1);
		assertThat(refreshed.hints().get(0).unlocked()).isTrue();

		// Another user has completely independent state (0 hints revealed)
		ProblemHintsStatusResponse otherUser = hintService.getHintStatus(slug, studentTwo.getEmail());
		assertThat(otherUser.revealedCount()).isZero();
		assertThat(otherUser.hints().get(0).unlocked()).isFalse();
		assertThat(otherUser.hints().get(0).content()).isNull();

		// Verify DB record exists for studentOne only
		assertThat(hintUsageRepository.findByUserIdAndProblemId(studentOne.getId(), problem.getId())).isPresent();
		assertThat(hintUsageRepository.findByUserIdAndProblemId(studentTwo.getId(), problem.getId())).isEmpty();

		// Opening hints does NOT deduct XP
		assertThat(userRepository.findById(studentOne.getId()).orElseThrow().getTotalXp()).isZero();
	}

	@Test
	void hintBasedXpRewardMatchesFourTiersFloorRoundingLedgerAndNoDeductionAfterSolve() {
		Problem p20 = ensureTestProblem("hint-xp-20-problem", 20);
		Problem p10 = ensureTestProblem("hint-xp-10-problem", 10);
		ExecutionResult accepted = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 15, 1024, null, null, List.of()
		);

		// 0 hints -> 100% (20 XP, 10 XP)
		PersistedSubmissionOutcome out0_20 = persistenceService.recordEvaluatedSubmission(
				studentZero, p20, ExecutionLanguage.JAVA, "class Main{}", accepted);
		PersistedSubmissionOutcome out0_10 = persistenceService.recordEvaluatedSubmission(
				studentZero, p10, ExecutionLanguage.JAVA, "class Main{}", accepted);
		assertThat(out0_20.xpAwarded()).isEqualTo(20);
		assertThat(out0_10.xpAwarded()).isEqualTo(10);
		assertThat(out0_20.hintsUsed()).isZero();
		assertThat(out0_20.originalXp()).isEqualTo(20);
		assertThat(out0_20.xpMultiplier()).isEqualByComparingTo(new BigDecimal("1.00"));
		assertThat(userRepository.findById(studentZero.getId()).orElseThrow().getTotalXp()).isEqualTo(30);

		// 1 hint -> 90% (18 XP, 9 XP)
		hintService.revealHint(p20.getSlug(), 1, studentOne.getEmail());
		hintService.revealHint(p10.getSlug(), 1, studentOne.getEmail());
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentOne, p20, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(18);
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentOne, p10, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(9);
		assertThat(userRepository.findById(studentOne.getId()).orElseThrow().getTotalXp()).isEqualTo(27);

		// 2 hints -> 75% (15 XP, 7 XP via floor(7.5))
		hintService.revealHint(p20.getSlug(), 1, studentTwo.getEmail());
		hintService.revealHint(p20.getSlug(), 2, studentTwo.getEmail());
		hintService.revealHint(p10.getSlug(), 1, studentTwo.getEmail());
		hintService.revealHint(p10.getSlug(), 2, studentTwo.getEmail());
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentTwo, p20, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(15);
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentTwo, p10, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(7);
		assertThat(userRepository.findById(studentTwo.getId()).orElseThrow().getTotalXp()).isEqualTo(22);

		// 3 hints -> 50% (10 XP, 5 XP)
		hintService.revealHint(p20.getSlug(), 1, studentThree.getEmail());
		hintService.revealHint(p20.getSlug(), 2, studentThree.getEmail());
		hintService.revealHint(p20.getSlug(), 3, studentThree.getEmail());
		hintService.revealHint(p10.getSlug(), 1, studentThree.getEmail());
		hintService.revealHint(p10.getSlug(), 2, studentThree.getEmail());
		hintService.revealHint(p10.getSlug(), 3, studentThree.getEmail());
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentThree, p20, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(10);
		assertThat(persistenceService.recordEvaluatedSubmission(
				studentThree, p10, ExecutionLanguage.JAVA, "class Main{}", accepted).xpAwarded()).isEqualTo(5);
		assertThat(userRepository.findById(studentThree.getId()).orElseThrow().getTotalXp()).isEqualTo(15);

		// Duplicate accepted submission awards ZERO extra XP
		PersistedSubmissionOutcome dup = persistenceService.recordEvaluatedSubmission(
				studentTwo, p20, ExecutionLanguage.PYTHON, "print(1)", accepted);
		assertThat(dup.newlySolved()).isFalse();
		assertThat(dup.xpAwarded()).isZero();
		assertThat(userRepository.findById(studentTwo.getId()).orElseThrow().getTotalXp()).isEqualTo(22);

		// Revealing Hint 3 AFTER already solving does NOT deduct XP or modify ledger/solve
		hintService.revealHint(p20.getSlug(), 3, studentTwo.getEmail());
		assertThat(userRepository.findById(studentTwo.getId()).orElseThrow().getTotalXp()).isEqualTo(22);
		UserProblemSolve solve = solveRepository.findByUserIdAndProblemId(studentTwo.getId(), p20.getId()).orElseThrow();
		assertThat(solve.getXpAwarded()).isEqualTo(15);
		assertThat(solve.getHintsUsed()).isEqualTo(2);
		assertThat(solve.getOriginalXp()).isEqualTo(20);
		assertThat(solve.getRewardPolicyVersion()).isEqualTo(HintXpRewardPolicy.POLICY_VERSION);

		// Verify XP ledger records match exact awarded amounts and hint metadata
		List<XpTransaction> txs = xpTransactionRepository.findFilteredForUser(
				studentTwo.getId(), null, null, null, null, PageRequest.of(0, 10));
		assertThat(txs).hasSize(2);
		assertThat(txs.stream().mapToInt(XpTransaction::getXpAmount).sum()).isEqualTo(22);
		assertThat(txs).allSatisfy(tx -> {
			assertThat(tx.getHintsUsed()).isEqualTo(2);
			assertThat(tx.getXpMultiplier()).isEqualByComparingTo(new BigDecimal("0.75"));
			assertThat(tx.getRewardPolicyVersion()).isEqualTo(HintXpRewardPolicy.POLICY_VERSION);
			assertThat(tx.getReason()).contains("2 hints");
		});

		// Verify hint usage row links solved submission + XP awarded
		UserProblemHintUsage usage = hintUsageRepository
				.findByUserIdAndProblemId(studentTwo.getId(), p20.getId()).orElseThrow();
		assertThat(usage.getSolveXpAwarded()).isEqualTo(15);
		assertThat(usage.getSolvedSubmissionId()).isNotNull();
	}

	@Test
	void adminProblemManagementValidatesAndPersistsHintsAndStructuredSections() {
		Subject dsa = subjectRepository.findBySlugIgnoreCase("dsa").orElseThrow();

		// Partial hints rejected on publish
		AdminProblemRequest partialHints = new AdminProblemRequest(
				dsa.getId(),
				"admin-partial-hints-prob",
				"Partial Hints Test",
				Difficulty.EASY,
				"Problem statement for testing partial hint validation.",
				"1 <= n <= 100",
				"One integer n",
				"Print n",
				"5",
				"5",
				"Simple echo problem.",
				10,
				1,
				true,
				List.of(new AdminTestCaseRequest("5", "5", true, 1)),
				null,
				List.of(new AdminProblemHintDto(null, 1, "CONCEPTUAL", "Read input", "Read the integer first.")),
				null, null, null, null
		);
		assertThatThrownBy(() -> adminProblemService.createProblem(admin.getEmail(), partialHints))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("all 3 progressive hints");

		// Complete 3 hints + structured fields succeed
		AdminProblemRequest validReq = new AdminProblemRequest(
				dsa.getId(),
				"admin-full-hints-prob",
				"Full Hints Test",
				Difficulty.EASY,
				"Given an integer n, print double its value.",
				"1 <= n <= 1000",
				"A single integer n.",
				"A single integer equal to 2 * n.",
				"5",
				"10",
				"Multiply input by 2.",
				10,
				2,
				true,
				List.of(new AdminTestCaseRequest("5", "10", true, 1)),
				null,
				List.of(
						new AdminProblemHintDto(null, 1, "CONCEPTUAL", "Arithmetic scaling", "Doubling means multiplying by 2."),
						new AdminProblemHintDto(null, 2, "APPROACH", "Read and compute", "Read n from stdin, compute 2 * n, then print."),
						new AdminProblemHintDto(null, 3, "IMPLEMENTATION", "Java Scanner", "Use Scanner.nextInt() and System.out.println(2 * n).")
				),
				List.of("2 * 5 equals 10."),
				List.of("Read integer n.", "Multiply by 2.", "Print the result."),
				List.of("n = 1 produces 2."),
				List.of("Practice basic stdin/stdout and integer arithmetic.")
		);

		AdminProblemDetailResponse created = adminProblemService.createProblem(admin.getEmail(), validReq);
		assertThat(created.hints()).hasSize(3);
		assertThat(created.taskSteps()).hasSize(3);
		assertThat(created.edgeCases()).containsExactly("n = 1 produces 2.");
		assertThat(created.learningObjectives()).hasSize(1);
		assertThat(created.sampleExplanations()).containsExactly("2 * 5 equals 10.");

		ProblemDetailResponse studentDetail = problemService.getPublishedProblemBySlug("admin-full-hints-prob");
		assertThat(studentDetail.totalHintsCount()).isEqualTo(3);
		assertThat(studentDetail.taskSteps()).hasSize(3);
		assertThat(studentDetail.edgeCases()).containsExactly("n = 1 produces 2.");
		assertThat(studentDetail.learningObjectives()).hasSize(1);
	}

	private User ensureUser(String email, String username, UserRole role) {
		return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
			User u = new User();
			u.setFullName(username);
			u.setUsername(username);
			u.setEmail(email);
			u.setPasswordHash("$2a$10$dummyhashvalueforisolatedtestonly123456789012345");
			u.setRole(role);
			u.setTotalXp(0);
			u.setActive(true);
			return userRepository.saveAndFlush(u);
		});
	}

	private Problem ensureTestProblem(String slug, int xpReward) {
		return problemRepository.findBySlugAndPublishedTrue(slug).orElseGet(() -> {
			Subject dsa = subjectRepository.findBySlugIgnoreCase("dsa").orElseThrow();
			AdminProblemRequest req = new AdminProblemRequest(
					dsa.getId(),
					slug,
					"Test Problem " + xpReward + " XP",
					xpReward >= 20 ? Difficulty.MEDIUM : Difficulty.EASY,
					"Given an input, compute the exact output according to rules.",
					"1 <= n <= 100",
					"Single integer n.",
					"Single integer output.",
					"1",
					"1",
					"Sample explanation.",
					xpReward,
					0,
					true,
					List.of(new AdminTestCaseRequest("1", "1", true, 1)),
					null,
					List.of(
							new AdminProblemHintDto(null, 1, "CONCEPTUAL", "Concept", "Consider the core relationship."),
							new AdminProblemHintDto(null, 2, "APPROACH", "Approach", "Break the calculation into steps."),
							new AdminProblemHintDto(null, 3, "IMPLEMENTATION", "Implementation", "Use standard input and output cleanly.")
					),
					null, null, null, null
			);
			AdminProblemDetailResponse created = adminProblemService.createProblem(admin.getEmail(), req);
			return problemRepository.findById(created.id()).orElseThrow();
		});
	}
}
