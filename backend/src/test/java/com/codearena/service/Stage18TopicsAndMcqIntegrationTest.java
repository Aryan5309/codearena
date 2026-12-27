package com.codearena.service;

import com.codearena.dto.AdminMcqQuestionRequest;
import com.codearena.dto.AdminMcqQuestionResponse;
import com.codearena.dto.AdminProblemDetailResponse;
import com.codearena.dto.AdminProblemRequest;
import com.codearena.dto.AdminTopicRequest;
import com.codearena.dto.AdminTopicResponse;
import com.codearena.dto.McqAnswerResultResponse;
import com.codearena.dto.McqAttemptAnswerItemRequest;
import com.codearena.dto.McqAttemptCreateRequest;
import com.codearena.dto.McqAttemptCreatedResponse;
import com.codearena.dto.McqAttemptDetailResponse;
import com.codearena.dto.McqAttemptSubmitRequest;
import com.codearena.dto.McqAttemptSummaryResponse;
import com.codearena.dto.McqQuestionPublicResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.TopicResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.McqOption;
import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.McqAttemptAnswerRepository;
import com.codearena.repository.McqAttemptRepository;
import com.codearena.repository.McqQuestionRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.repository.UserMcqSolveRepository;
import com.codearena.repository.UserRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		AdminAuditService.class,
		NotificationService.class,
		TopicService.class,
		McqService.class,
		AdminProblemService.class,
		ProblemService.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage18_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.execution.queue.worker-enabled=false",
		"judge0.enabled=false"
})
class Stage18TopicsAndMcqIntegrationTest {

	@Autowired
	private TopicService topicService;

	@Autowired
	private McqService mcqService;

	@Autowired
	private AdminProblemService adminProblemService;

	@Autowired
	private ProblemService problemService;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private TopicRepository topicRepository;

	@Autowired
	private McqQuestionRepository mcqQuestionRepository;

	@Autowired
	private McqAttemptRepository mcqAttemptRepository;

	@Autowired
	private McqAttemptAnswerRepository mcqAttemptAnswerRepository;

	@Autowired
	private UserMcqSolveRepository userMcqSolveRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private AdminAuditLogRepository auditLogRepository;

	private User admin;
	private User alice;
	private User bob;
	private Subject dsa;
	private Subject dbms;

	@BeforeEach
	void setUp() {
		mcqAttemptAnswerRepository.deleteAll();
		mcqAttemptRepository.deleteAll();
		userMcqSolveRepository.deleteAll();
		mcqQuestionRepository.deleteAll();
		auditLogRepository.deleteAll();

		// Detach topic refs from problems before clearing topics
		problemRepository.findAll().forEach(p -> {
			if (p.getTopic() != null) {
				p.setTopic(null);
				problemRepository.saveAndFlush(p);
			}
		});
		topicRepository.deleteAll();

		admin = ensureUser("Admin 18", "admin_18", "admin18@test.edu", UserRole.ADMIN);
		alice = ensureUser("Alice 18", "alice_18", "alice18@test.edu", UserRole.STUDENT);
		bob = ensureUser("Bob 18", "bob_18", "bob18@test.edu", UserRole.STUDENT);

		alice.setTotalXp(0);
		alice = userRepository.saveAndFlush(alice);
		bob.setTotalXp(0);
		bob = userRepository.saveAndFlush(bob);

		dsa = subjectRepository.findBySlugIgnoreCase("dsa").orElseThrow();
		dbms = subjectRepository.findBySlugIgnoreCase("dbms").orElseThrow();
	}

	@Test
	void topicCrudPublishValidationAndProblemSubjectConsistencyWork() {
		// Existing 10 seeded problems continue working without topics
		assertThat(problemRepository.findBySlugAndPublishedTrue("two-sum")).isPresent();
		assertThat(problemRepository.findBySlugAndPublishedTrue("two-sum").orElseThrow().getTopic()).isNull();

		// Invalid subject rejected
		assertThatThrownBy(() -> topicService.createTopic(
				admin.getEmail(),
				999999L,
				new AdminTopicRequest("Ghost Topic", "ghost-topic", "desc", 1, false)
		)).isInstanceOf(ResourceNotFoundException.class);

		// Create draft topic in DSA
		AdminTopicResponse arraysDraft = topicService.createTopic(
				admin.getEmail(),
				dsa.getId(),
				new AdminTopicRequest("Arrays & Hashing", "arrays-hashing", "Array basics", 1, false)
		);
		assertThat(arraysDraft.published()).isFalse();

		// Duplicate slug inside same subject rejected
		assertThatThrownBy(() -> topicService.createTopic(
				admin.getEmail(),
				dsa.getId(),
				new AdminTopicRequest("Arrays Duplicate", "arrays-hashing", "dup", 2, false)
		)).isInstanceOf(DuplicateResourceException.class);

		// Same slug inside DIFFERENT subject allowed
		AdminTopicResponse dbmsSameSlug = topicService.createTopic(
				admin.getEmail(),
				dbms.getId(),
				new AdminTopicRequest("DBMS Intro", "arrays-hashing", "Allowed across subjects", 1, false)
		);
		assertThat(dbmsSameSlug.subjectId()).isEqualTo(dbms.getId());

		// Student cannot see unpublished topic
		assertThat(topicService.getPublishedTopicsBySubject("dsa")).isEmpty();
		assertThatThrownBy(() -> topicService.getPublishedTopicBySlug("arrays-hashing", "dsa"))
				.isInstanceOf(ResourceNotFoundException.class);

		// Update + publish topic
		AdminTopicResponse updated = topicService.updateTopic(
				admin.getEmail(),
				arraysDraft.id(),
				new AdminTopicRequest("Arrays & Two Pointers", "arrays-hashing", "Updated desc", 2, false)
		);
		assertThat(updated.name()).isEqualTo("Arrays & Two Pointers");

		AdminTopicResponse published = topicService.setTopicPublished(admin.getEmail(), arraysDraft.id(), true);
		assertThat(published.published()).isTrue();

		List<TopicResponse> studentTopics = topicService.getPublishedTopicsBySubject("dsa");
		assertThat(studentTopics).hasSize(1);
		assertThat(studentTopics.get(0).slug()).isEqualTo("arrays-hashing");

		// Unpublish hides topic again
		topicService.setTopicPublished(admin.getEmail(), arraysDraft.id(), false);
		assertThat(topicService.getPublishedTopicsBySubject("dsa")).isEmpty();

		// Re-publish and check problem-topic subject consistency
		topicService.setTopicPublished(admin.getEmail(), arraysDraft.id(), true);

		AdminProblemRequest wrongSubjectTopicReq = new AdminProblemRequest(
				dsa.getId(), "stage18-mismatch-prob", "Mismatch Problem", Difficulty.EASY,
				"Statement", null, null, null, null, null, null, 10, 0, false, List.of(),
				dbmsSameSlug.id()
		);
		assertThatThrownBy(() -> adminProblemService.createProblem(admin.getEmail(), wrongSubjectTopicReq))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("does not belong");

		AdminProblemRequest validTopicReq = new AdminProblemRequest(
				dsa.getId(), "stage18-valid-prob", "Valid Topic Problem", Difficulty.EASY,
				"Statement", null, null, null, null, null, null, 10, 0, false, List.of(),
				arraysDraft.id()
		);
		AdminProblemDetailResponse created = adminProblemService.createProblem(admin.getEmail(), validTopicReq);
		assertThat(problemRepository.findById(created.id()).orElseThrow().getTopic().getId())
				.isEqualTo(arraysDraft.id());

		// Audit logs recorded for admin topic mutations
		assertThat(auditLogRepository.findFilteredLogs(null, "TOPIC", org.springframework.data.domain.PageRequest.of(0, 20))
				.getTotalElements()).isGreaterThanOrEqualTo(5L);
	}

	@Test
	void mcqAdminValidationAndStudentAnswerSecurityAndConcurrentXpWork() throws Exception {
		AdminTopicResponse dsaTopic = topicService.createTopic(
				admin.getEmail(),
				dsa.getId(),
				new AdminTopicRequest("Complexity", "complexity", "Big-O", 1, true)
		);
		AdminTopicResponse dbmsTopic = topicService.createTopic(
				admin.getEmail(),
				dbms.getId(),
				new AdminTopicRequest("Normalization", "normalization", "1NF-BCNF", 1, true)
		);

		// Invalid correctOption rejected
		assertThatThrownBy(() -> mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), dsaTopic.id(), Difficulty.EASY,
						"Bad option?", "1", "2", "3", "4", "E", "Because", 5, 1, false
				)
		)).isInstanceOf(IllegalArgumentException.class);

		// Cross-subject topic rejected
		assertThatThrownBy(() -> mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), dbmsTopic.id(), Difficulty.EASY,
						"Cross topic?", "1", "2", "3", "4", "A", "Because", 5, 1, false
				)
		)).isInstanceOf(IllegalArgumentException.class);

		// Publishing without explanation rejected on create and on PATCH publish
		assertThatThrownBy(() -> mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), dsaTopic.id(), Difficulty.EASY,
						"No expl?", "O(1)", "O(n)", "O(log n)", "O(n^2)", "C", "   ", 5, 1, true
				)
		)).isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Explanation is required");

		AdminMcqQuestionResponse draft = mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), dsaTopic.id(), Difficulty.EASY,
						"Binary search time complexity?",
						"O(1)", "O(n)", "O(log n)", "O(n log n)",
						"C", null, 10, 1, false
				)
		);
		assertThatThrownBy(() -> mcqService.setQuestionPublished(admin.getEmail(), draft.id(), true))
				.isInstanceOf(IllegalArgumentException.class);

		// Unpublished question cannot be retrieved or attempted by students
		assertThatThrownBy(() -> mcqService.getPublishedQuestion(alice.getEmail(), draft.id()))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> mcqService.submitSingleAnswer(alice.getEmail(), draft.id(), "C"))
				.isInstanceOf(ResourceNotFoundException.class);

		// Update with explanation & publish
		mcqService.updateQuestion(
				admin.getEmail(),
				draft.id(),
				new AdminMcqQuestionRequest(
						dsa.getId(), dsaTopic.id(), Difficulty.EASY,
						"Binary search time complexity?",
						"O(1)", "O(n)", "O(log n)", "O(n log n)",
						"C", "Each step halves the search interval.", 10, 1, true
				)
		);

		// Unanswered list & get return public DTO without correctOption/explanation
		PagedResponse<McqQuestionPublicResponse> listed = mcqService.listPublishedQuestions(
				alice.getEmail(), "dsa", "complexity", "EASY", 0, 10
		);
		assertThat(listed.items()).hasSize(1);
		assertThat(listed.items().get(0).solved()).isFalse();

		// Incorrect answer gives 0 XP and reveals answer + explanation
		McqAnswerResultResponse wrong = mcqService.submitSingleAnswer(alice.getEmail(), draft.id(), "A");
		assertThat(wrong.correct()).isFalse();
		assertThat(wrong.xpAwarded()).isZero();
		assertThat(wrong.newlySolved()).isFalse();
		assertThat(wrong.correctOption()).isEqualTo(McqOption.C);
		assertThat(wrong.explanation()).isEqualTo("Each step halves the search interval.");
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isZero();

		// Concurrent duplicate correct submissions award XP strictly ONCE
		ExecutorService pool = Executors.newFixedThreadPool(4);
		CountDownLatch ready = new CountDownLatch(4);
		CountDownLatch start = new CountDownLatch(1);
		AtomicInteger totalAwarded = new AtomicInteger();
		AtomicInteger newlySolvedCount = new AtomicInteger();
		List<Future<McqAnswerResultResponse>> futures = new ArrayList<>();

		for (int i = 0; i < 4; i++) {
			futures.add(pool.submit(() -> {
				ready.countDown();
				start.await();
				return mcqService.submitSingleAnswer(alice.getEmail(), draft.id(), "C");
			}));
		}
		ready.await();
		start.countDown();
		for (Future<McqAnswerResultResponse> f : futures) {
			McqAnswerResultResponse res = f.get();
			totalAwarded.addAndGet(res.xpAwarded());
			if (res.newlySolved()) {
				newlySolvedCount.incrementAndGet();
			}
		}
		pool.shutdown();

		assertThat(newlySolvedCount.get()).isEqualTo(1);
		assertThat(totalAwarded.get()).isEqualTo(10);
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isEqualTo(10);
		assertThat(userMcqSolveRepository.countByUserId(alice.getId())).isEqualTo(1L);

		// Reattempt after solved gives 0 XP
		McqAnswerResultResponse reattempt = mcqService.submitSingleAnswer(alice.getEmail(), draft.id(), "C");
		assertThat(reattempt.correct()).isTrue();
		assertThat(reattempt.xpAwarded()).isZero();
		assertThat(reattempt.newlySolved()).isFalse();

		// Audit log recorded for admin MCQ mutations
		assertThat(auditLogRepository.findFilteredLogs(null, "MCQ_QUESTION", org.springframework.data.domain.PageRequest.of(0, 20))
				.getTotalElements()).isGreaterThanOrEqualTo(2L);
	}

	@Test
	void quizAttemptLifecycleScoringOwnershipAndDuplicateSubmitProtectionWork() {
		AdminTopicResponse topic = topicService.createTopic(
				admin.getEmail(),
				dsa.getId(),
				new AdminTopicRequest("Stacks", "stacks", "LIFO", 1, true)
		);

		AdminMcqQuestionResponse q1 = mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), topic.id(), Difficulty.EASY,
						"Q1?", "A1", "B1", "C1", "D1", "A", "Exp 1", 5, 1, true
				)
		);
		AdminMcqQuestionResponse q2 = mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), topic.id(), Difficulty.MEDIUM,
						"Q2?", "A2", "B2", "C2", "D2", "B", "Exp 2", 10, 2, true
				)
		);
		AdminMcqQuestionResponse q3 = mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), topic.id(), Difficulty.HARD,
						"Q3?", "A3", "B3", "C3", "D3", "D", "Exp 3", 15, 3, true
				)
		);

		// Duplicate question IDs rejected on attempt creation
		assertThatThrownBy(() -> mcqService.createAttempt(
				alice.getEmail(),
				new McqAttemptCreateRequest("dsa", "stacks", List.of(q1.id(), q1.id()))
		)).isInstanceOf(IllegalArgumentException.class);

		// Pre-solve q1 so quiz submit awards XP only for q2 (not double-counting q1!)
		mcqService.submitSingleAnswer(alice.getEmail(), q1.id(), "A");
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isEqualTo(5);

		McqAttemptCreatedResponse created = mcqService.createAttempt(
				alice.getEmail(),
				new McqAttemptCreateRequest("dsa", "stacks", List.of(q1.id(), q2.id(), q3.id()))
		);
		assertThat(created.totalQuestions()).isEqualTo(3);

		// Before submission: owner sees questions without results/answers
		McqAttemptDetailResponse beforeSubmit = mcqService.getOwnedAttempt(alice.getEmail(), created.attemptId());
		assertThat(beforeSubmit.submitted()).isFalse();
		assertThat(beforeSubmit.questions()).hasSize(3);
		assertThat(beforeSubmit.results()).isEmpty();

		// Another student cannot access Alice's attempt
		assertThatThrownBy(() -> mcqService.getOwnedAttempt(bob.getEmail(), created.attemptId()))
				.isInstanceOf(ResourceNotFoundException.class);

		// Submit: q1 correct (already solved -> 0 XP), q2 correct (new -> 10 XP), q3 wrong (0 XP)
		McqAttemptDetailResponse submitted = mcqService.submitAttempt(
				alice.getEmail(),
				created.attemptId(),
				new McqAttemptSubmitRequest(List.of(
						new McqAttemptAnswerItemRequest(q1.id(), "A"),
						new McqAttemptAnswerItemRequest(q2.id(), "B"),
						new McqAttemptAnswerItemRequest(q3.id(), "C")
				))
		);

		assertThat(submitted.submitted()).isTrue();
		assertThat(submitted.totalQuestions()).isEqualTo(3);
		assertThat(submitted.correctCount()).isEqualTo(2);
		assertThat(submitted.incorrectCount()).isEqualTo(1);
		assertThat(submitted.scorePercent()).isEqualByComparingTo(new BigDecimal("66.67"));
		assertThat(submitted.xpAwarded()).isEqualTo(10);
		assertThat(submitted.results()).hasSize(3);
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isEqualTo(15);

		// Double submit rejected with 409 DuplicateResourceException
		assertThatThrownBy(() -> mcqService.submitAttempt(
				alice.getEmail(),
				created.attemptId(),
				new McqAttemptSubmitRequest(List.of(
						new McqAttemptAnswerItemRequest(q1.id(), "A")
				))
		)).isInstanceOf(DuplicateResourceException.class);

		// History is strictly owner-scoped
		List<McqAttemptSummaryResponse> aliceHistory = mcqService.getAttemptHistory(alice.getEmail());
		assertThat(aliceHistory).hasSize(2); // 1 single answer + 1 quiz attempt
		assertThat(mcqService.getAttemptHistory(bob.getEmail())).isEmpty();
	}

	@Test
	void ambiguousTopicSlugRequiresSubjectAndProblemVisibilityRespectsTopicPublication() {
		// Unique topic slug resolves cleanly without subjectSlug
		AdminTopicResponse uniqueTopic = topicService.createTopic(
				admin.getEmail(),
				dsa.getId(),
				new AdminTopicRequest("Dynamic Programming", "dynamic-programming", "DP", 1, true)
		);
		assertThat(topicService.getPublishedTopicBySlug("dynamic-programming", null).id())
				.isEqualTo(uniqueTopic.id());

		// Missing topic -> 404
		assertThatThrownBy(() -> topicService.getPublishedTopicBySlug("nonexistent-topic", null))
				.isInstanceOf(ResourceNotFoundException.class);

		// Duplicate slug across two subjects: ambiguous without subjectSlug -> 409, unambiguous with subjectSlug -> 200
		AdminTopicResponse dsaIntro = topicService.createTopic(
				admin.getEmail(), dsa.getId(), new AdminTopicRequest("DSA Intro", "intro", "Intro", 2, true)
		);
		AdminTopicResponse dbmsIntro = topicService.createTopic(
				admin.getEmail(), dbms.getId(), new AdminTopicRequest("DBMS Intro", "intro", "Intro", 2, true)
		);
		assertThatThrownBy(() -> topicService.getPublishedTopicBySlug("intro", null))
				.isInstanceOf(DuplicateResourceException.class)
				.hasMessageContaining("subjectSlug");
		assertThat(topicService.getPublishedTopicBySlug("intro", "dsa").id()).isEqualTo(dsaIntro.id());
		assertThat(topicService.getPublishedTopicBySlug("intro", "dbms").id()).isEqualTo(dbmsIntro.id());

		// M3: coding problem visibility (null topic visible, published topic visible, unpublished topic hidden)
		com.codearena.dto.AdminTestCaseRequest sampleCase = new com.codearena.dto.AdminTestCaseRequest("1", "1", true, 1);
		AdminProblemDetailResponse pubTopicProb = adminProblemService.createProblem(
				admin.getEmail(),
				new AdminProblemRequest(
						dsa.getId(), "stage18-pub-topic-prob", "Pub Topic Prob", Difficulty.EASY,
						"Stmt", null, null, null, "1", "1", null, 10, 1, true, List.of(sampleCase),
						dsaIntro.id()
				)
		);
		AdminTopicResponse hiddenTopic = topicService.createTopic(
				admin.getEmail(), dsa.getId(), new AdminTopicRequest("Hidden Topic", "hidden-topic", "Hidden", 3, false)
		);
		AdminProblemDetailResponse hiddenTopicProb = adminProblemService.createProblem(
				admin.getEmail(),
				new AdminProblemRequest(
						dsa.getId(), "stage18-hidden-topic-prob", "Hidden Topic Prob", Difficulty.EASY,
						"Stmt", null, null, null, "1", "1", null, 10, 2, true, List.of(sampleCase),
						hiddenTopic.id()
				)
		);

		List<String> visibleSlugs = problemService.getPublishedProblemsBySubject("dsa", null)
				.stream().map(com.codearena.dto.ProblemResponse::slug).toList();
		assertThat(visibleSlugs).contains("two-sum", pubTopicProb.slug());
		assertThat(visibleSlugs).doesNotContain(hiddenTopicProb.slug());
		assertThat(problemService.getPublishedProblemBySlug("two-sum").slug()).isEqualTo("two-sum");
		assertThat(problemService.getPublishedProblemBySlug(pubTopicProb.slug()).slug()).isEqualTo(pubTopicProb.slug());
		assertThatThrownBy(() -> problemService.getPublishedProblemBySlug(hiddenTopicProb.slug()))
				.isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void activeQuizCanFinishAfterQuestionUnpublishAndNullQuestionIdsRejected() {
		AdminTopicResponse topic = topicService.createTopic(
				admin.getEmail(), dsa.getId(), new AdminTopicRequest("Queues", "queues", "FIFO", 1, true)
		);
		AdminMcqQuestionResponse q = mcqService.createQuestion(
				admin.getEmail(),
				new AdminMcqQuestionRequest(
						dsa.getId(), topic.id(), Difficulty.EASY,
						"Queue order?", "LIFO", "FIFO", "Random", "Sorted", "B", "First in, first out.", 5, 1, true
				)
		);

		// M2: null element inside questionIds rejected at service level too
		List<Long> withNull = new ArrayList<>();
		withNull.add(q.id());
		withNull.add(null);
		assertThatThrownBy(() -> mcqService.createAttempt(
				alice.getEmail(), new McqAttemptCreateRequest("dsa", "queues", withNull)
		)).isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("null");

		// Start attempt while published
		McqAttemptCreatedResponse attempt = mcqService.createAttempt(
				alice.getEmail(), new McqAttemptCreateRequest("dsa", "queues", List.of(q.id()))
		);

		// Admin unpublishes the question AFTER attempt started
		mcqService.setQuestionPublished(admin.getEmail(), q.id(), false);

		// New standalone submission & new attempt must reject the unpublished question
		assertThatThrownBy(() -> mcqService.submitSingleAnswer(alice.getEmail(), q.id(), "B"))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> mcqService.createAttempt(
				alice.getEmail(), new McqAttemptCreateRequest("dsa", "queues", List.of(q.id()))
		)).isInstanceOf(ResourceNotFoundException.class);

		// Active attempt can still be completed with full ownership & XP guarantees
		assertThatThrownBy(() -> mcqService.getOwnedAttempt(bob.getEmail(), attempt.attemptId()))
				.isInstanceOf(ResourceNotFoundException.class);
		McqAttemptDetailResponse completed = mcqService.submitAttempt(
				alice.getEmail(),
				attempt.attemptId(),
				new McqAttemptSubmitRequest(List.of(new McqAttemptAnswerItemRequest(q.id(), "B")))
		);
		assertThat(completed.submitted()).isTrue();
		assertThat(completed.correctCount()).isEqualTo(1);
		assertThat(completed.xpAwarded()).isEqualTo(5);
		assertThat(userRepository.findById(alice.getId()).orElseThrow().getTotalXp()).isEqualTo(5);
	}

	@Test
	void dbConflictRetryHandlesTidbAndMysqlTransientCodesAndSkipsBusinessErrors() {
		for (Object[] spec : new Object[][] {
				{ "40001", 9007 },
				{ "40001", 0 },
				{ "HY000", 1205 },
				{ "40001", 1213 }
		}) {
			String sqlState = (String) spec[0];
			int errorCode = (int) spec[1];
			AtomicInteger attempts = new AtomicInteger();
			String outcome = DbConflictRetry.execute(() -> {
				if (attempts.incrementAndGet() < 2) {
					throw new org.springframework.dao.CannotAcquireLockException(
							"Transient lock", new java.sql.SQLException("Simulated conflict", sqlState, errorCode)
					);
				}
				return "ok";
			});
			assertThat(outcome).isEqualTo("ok");
			assertThat(attempts.get()).isEqualTo(2);
		}

		for (RuntimeException nonTransient : List.of(
				new IllegalArgumentException("bad option"),
				new ResourceNotFoundException("not found"),
				new DuplicateResourceException("double submit")
		)) {
			AtomicInteger attempts = new AtomicInteger();
			assertThatThrownBy(() -> DbConflictRetry.execute(() -> {
				attempts.incrementAndGet();
				throw nonTransient;
			})).isSameAs(nonTransient);
			assertThat(attempts.get()).isEqualTo(1);
		}
	}

	private User ensureUser(String fullName, String username, String email, UserRole role) {
		return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
			User u = new User();
			u.setFullName(fullName);
			u.setUsername(username);
			u.setEmail(email);
			u.setPasswordHash("bcrypt-placeholder");
			u.setRole(role);
			u.setTotalXp(0);
			u.setActive(true);
			return userRepository.saveAndFlush(u);
		});
	}
}
