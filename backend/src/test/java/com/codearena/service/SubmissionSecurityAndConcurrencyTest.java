package com.codearena.service;

import com.codearena.config.Judge0Properties;
import com.codearena.dto.CodeExecutionRequest;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.CodeExecutionEngine;
import com.codearena.service.execution.CodeExecutionService;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.execution.MockCodeExecutionEngine;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantLock;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SubmissionSecurityAndConcurrencyTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private ProblemRepository problemRepository;

	@Mock
	private TestCaseRepository testCaseRepository;

	@Mock
	private SubmissionRepository submissionRepository;

	@Mock
	private UserProblemSolveRepository userProblemSolveRepository;

	@Test
	void concurrentAcceptedSubmissionsAwardFirstSolveXpExactlyOnceUnderRowLocking() throws Exception {
		SubmissionRepository atomicSubmissionRepo = mock(SubmissionRepository.class);
		UserProblemSolveRepository atomicSolveRepo = mock(UserProblemSolveRepository.class);
		UserRepository lockingUserRepo = mock(UserRepository.class);

		ReentrantLock userRowLock = new ReentrantLock();
		AtomicLong submissionSeq = new AtomicLong(100L);
		Set<String> solvedPairs = ConcurrentHashMap.newKeySet();
		AtomicInteger persistedSolveRecords = new AtomicInteger(0);
		AtomicInteger totalUserXp = new AtomicInteger(0);

		User user = buildStudent(7L, "student7@college.edu");
		Problem problem = buildProblem(50L, "two-sum", 20);
		ExecutionResult acceptedResult = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 18, 1024, null, null, List.of()
		);

		when(lockingUserRepo.findActiveByIdForUpdate(7L)).thenAnswer(inv -> {
			userRowLock.lock();
			return Optional.of(user);
		});
		when(atomicSolveRepo.existsByUserIdAndProblemId(7L, 50L))
				.thenAnswer(inv -> solvedPairs.contains("7:50"));
		when(atomicSubmissionRepo.save(any(Submission.class))).thenAnswer(inv -> {
			Submission s = inv.getArgument(0);
			ReflectionTestUtils.setField(s, "id", submissionSeq.incrementAndGet());
			return s;
		});
		when(atomicSolveRepo.saveAndFlush(any(UserProblemSolve.class))).thenAnswer(inv -> {
			UserProblemSolve solve = inv.getArgument(0);
			String pairKey = solve.getUser().getId() + ":" + solve.getProblem().getId();
			if (!solvedPairs.add(pairKey)) {
				throw new IllegalStateException("Duplicate solve record inserted");
			}
			persistedSolveRecords.incrementAndGet();
			return solve;
		});
		when(lockingUserRepo.incrementTotalXp(7L, 20)).thenAnswer(inv -> {
			totalUserXp.addAndGet(20);
			return 1;
		});

		SubmissionPersistenceService persistenceService = new SubmissionPersistenceService(
				atomicSubmissionRepo, atomicSolveRepo, lockingUserRepo
		);

		int threadCount = 8;
		ExecutorService pool = Executors.newFixedThreadPool(threadCount);
		CountDownLatch ready = new CountDownLatch(threadCount);
		CountDownLatch start = new CountDownLatch(1);
		List<Future<PersistedSubmissionOutcome>> futures = new ArrayList<>();

		for (int i = 0; i < threadCount; i++) {
			futures.add(pool.submit(() -> {
				ready.countDown();
				start.await(5, TimeUnit.SECONDS);
				try {
					return persistenceService.recordEvaluatedSubmission(
							user, problem, ExecutionLanguage.JAVA, "class Main {}", acceptedResult
					);
				} finally {
					if (userRowLock.isHeldByCurrentThread()) {
						userRowLock.unlock();
					}
				}
			}));
		}

		assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
		start.countDown();

		List<PersistedSubmissionOutcome> outcomes = new ArrayList<>();
		for (Future<PersistedSubmissionOutcome> f : futures) {
			outcomes.add(f.get(5, TimeUnit.SECONDS));
		}
		pool.shutdownNow();

		long newlySolvedCount = outcomes.stream().filter(PersistedSubmissionOutcome::newlySolved).count();
		int sumXpAwarded = outcomes.stream().mapToInt(PersistedSubmissionOutcome::xpAwarded).sum();

		assertThat(newlySolvedCount).isEqualTo(1L);
		assertThat(sumXpAwarded).isEqualTo(20);
		assertThat(persistedSolveRecords.get()).isEqualTo(1);
		assertThat(totalUserXp.get()).isEqualTo(20);
	}

	@Test
	void infrastructureFailureNeverCreatesSubmissionOrAwardsXp() {
		Judge0Properties properties = new Judge0Properties();
		CodeExecutionEngine failingEngine = MockCodeExecutionEngine.withHandler(properties, req -> {
			throw new ExecutionUnavailableException("Judge0 sandbox timed out.");
		});
		CodeExecutionService codeExecutionService = new CodeExecutionService(failingEngine, properties);
		SubmissionPersistenceService persistenceService = new SubmissionPersistenceService(
				submissionRepository, userProblemSolveRepository, userRepository
		);
		SubmissionService service = new SubmissionService(
				userRepository, problemRepository, testCaseRepository, submissionRepository,
				codeExecutionService, persistenceService
		);

		User user = buildStudent(10L, "rohan@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 20);
		TestCase tc = new TestCase();
		ReflectionTestUtils.setField(tc, "id", 1L);
		tc.setOrderIndex(1);
		tc.setSample(false);
		tc.setInputData("1 2");
		tc.setExpectedOutput("3");

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(100L)).thenReturn(List.of(tc));

		assertThatThrownBy(() -> service.submitSolution(
				"two-sum",
				new CodeExecutionRequest("python", "print(3)"),
				"rohan@college.edu"
		)).isInstanceOf(ExecutionUnavailableException.class);

		verifyNoInteractions(submissionRepository, userProblemSolveRepository);
		verify(userRepository, never()).incrementTotalXp(any(), any(Integer.class));
	}

	@Test
	void studentHistoryLookupIsolatesOwnedSubmissionsFromOtherStudents() {
		Judge0Properties properties = new Judge0Properties();
		CodeExecutionService codeExecutionService = new CodeExecutionService(
				new MockCodeExecutionEngine(properties), properties
		);
		SubmissionPersistenceService persistenceService = new SubmissionPersistenceService(
				submissionRepository, userProblemSolveRepository, userRepository
		);
		SubmissionService service = new SubmissionService(
				userRepository, problemRepository, testCaseRepository, submissionRepository,
				codeExecutionService, persistenceService
		);

		User alice = buildStudent(10L, "alice@college.edu");
		Problem problem = buildProblem(100L, "two-sum", 10);

		Submission aliceSubmission = new Submission();
		ReflectionTestUtils.setField(aliceSubmission, "id", 301L);
		aliceSubmission.setUser(alice);
		aliceSubmission.setProblem(problem);
		aliceSubmission.setLanguage("java");
		aliceSubmission.setVerdict(SubmissionVerdict.ACCEPTED);
		aliceSubmission.setExecutionTimeMs(15);
		aliceSubmission.setMemoryUsedKb(512);
		aliceSubmission.setXpAwarded(10);

		when(userRepository.findByEmailIgnoreCase("alice@college.edu")).thenReturn(Optional.of(alice));
		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(problem));
		when(submissionRepository.findByUserIdAndProblemIdOrderByCreatedAtDesc(10L, 100L))
				.thenReturn(List.of(aliceSubmission));

		List<SubmissionHistoryResponse> history = service.getProblemSubmissions("two-sum", "alice@college.edu");

		assertThat(history).hasSize(1);
		assertThat(history.get(0).id()).isEqualTo(301L);
		verify(submissionRepository).findByUserIdAndProblemIdOrderByCreatedAtDesc(10L, 100L);
		verify(submissionRepository, never()).findByUserIdAndProblemIdOrderByCreatedAtDesc(11L, 100L);
	}

	private User buildStudent(Long id, String email) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setFullName("Student " + id);
		user.setUsername("student_" + id);
		user.setEmail(email);
		user.setPasswordHash("hashed");
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(0);
		user.setActive(true);
		return user;
	}

	private Problem buildProblem(Long id, String slug, int xpReward) {
		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", 1L);
		subject.setSlug("dsa");
		subject.setName("DSA");
		subject.setActive(true);

		Problem problem = new Problem();
		ReflectionTestUtils.setField(problem, "id", id);
		problem.setSubject(subject);
		problem.setSlug(slug);
		problem.setTitle("Two Sum");
		problem.setDifficulty(Difficulty.EASY);
		problem.setStatement("Statement");
		problem.setXpReward(xpReward);
		problem.setPublished(true);
		return problem;
	}
}
