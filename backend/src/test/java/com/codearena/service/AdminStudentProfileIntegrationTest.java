package com.codearena.service;

import com.codearena.dto.AdminStudentProfileDtos.AdminActivityTimelineResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminCodingActivityItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptDetailResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMockTestsResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminStudentProfileOverviewResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminSubjectProgressItemResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminXpHistoryResponse;
import com.codearena.dto.McqAttemptCreateRequest;
import com.codearena.dto.McqAttemptSubmitRequest;
import com.codearena.dto.McqAttemptAnswerItemRequest;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.McqOption;
import com.codearena.entity.McqQuestion;
import com.codearena.entity.Problem;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.entity.SqlSubmissionVerdict;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.entity.XpTransaction;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.McqQuestionRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.XpTransactionRepository;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import com.codearena.service.sql.SqlSubmissionPersistenceService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		AdminAuditService.class,
		TopicService.class,
		XpLedgerService.class,
		SubmissionPersistenceService.class,
		McqService.class,
		SqlSubmissionPersistenceService.class,
		ProfileStatsService.class,
		AdminStudentProfileService.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_admin_student_profile_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class AdminStudentProfileIntegrationTest {

	@Autowired private UserRepository userRepository;
	@Autowired private SubjectRepository subjectRepository;
	@Autowired private TopicRepository topicRepository;
	@Autowired private ProblemRepository problemRepository;
	@Autowired private McqQuestionRepository mcqQuestionRepository;
	@Autowired private SqlChallengeRepository sqlChallengeRepository;
	@Autowired private SubmissionRepository submissionRepository;
	@Autowired private UserProblemSolveRepository solveRepository;
	@Autowired private XpTransactionRepository xpTransactionRepository;
	@Autowired private SubmissionPersistenceService submissionPersistenceService;
	@Autowired private McqService mcqService;
	@Autowired private SqlSubmissionPersistenceService sqlSubmissionPersistenceService;
	@Autowired private ProfileStatsService profileStatsService;
	@Autowired private AdminStudentProfileService adminStudentProfileService;
	@Autowired private XpLedgerService xpLedgerService;
	@Autowired private PlatformTransactionManager transactionManager;

	@Test
	void fullLifecycleParityXpLedgerMcqRedactionSubjectProgressTimelineAndPagination() {
		String suffix = UUID.randomUUID().toString().substring(0, 6);
		User student = createStudent("rich-" + suffix + "@test.local", "rich_" + suffix);
		User emptyStudent = createStudent("empty-" + suffix + "@test.local", "empty_" + suffix);

		Subject javaSubj = subjectRepository.findBySlugIgnoreCase("java").orElseThrow();
		Subject dbmsSubj = subjectRepository.findBySlugIgnoreCase("dbms").orElseThrow();

		// 1. Coding submissions: 1 WA + 1 first ACCEPTED (+10 XP) + 1 repeat ACCEPTED (+0 XP)
		Problem javaProb = problemRepository.findBySlugIgnoreCase("hello-java").orElseThrow();
		int probXp = javaProb.getXpReward();
		ExecutionResult wa = new ExecutionResult(SubmissionVerdict.WRONG_ANSWER, 12, 1024, null, null, List.of());
		ExecutionResult ac = new ExecutionResult(SubmissionVerdict.ACCEPTED, 15, 2048, null, null, List.of());

		submissionPersistenceService.recordEvaluatedSubmission(student, javaProb, ExecutionLanguage.JAVA, "bad", wa);
		var firstSolve = submissionPersistenceService.recordEvaluatedSubmission(student, javaProb, ExecutionLanguage.JAVA, "ok1", ac);
		var repeatSolve = submissionPersistenceService.recordEvaluatedSubmission(student, javaProb, ExecutionLanguage.JAVA, "ok2", ac);

		assertThat(firstSolve.xpAwarded()).isEqualTo(probXp);
		assertThat(repeatSolve.xpAwarded()).isEqualTo(0);

		// 2. MCQ single practice + completed quiz (with 1 unanswered!) + active in-progress quiz
		Topic dbmsTopic = topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(dbmsSubj.getId()).stream()
				.filter(t -> Boolean.TRUE.equals(t.getPublished())).findFirst().orElse(null);
		McqQuestion q1 = createMcq(dbmsSubj, dbmsTopic, McqOption.A, 5, "Q1 " + suffix);
		McqQuestion q2 = createMcq(dbmsSubj, dbmsTopic, McqOption.B, 5, "Q2 " + suffix);
		McqQuestion q3 = createMcq(dbmsSubj, dbmsTopic, McqOption.C, 5, "Q3 " + suffix);

		var practiceRes = mcqService.submitSingleAnswer(student.getEmail(), q1.getId(), "A");
		assertThat(practiceRes.xpAwarded()).isEqualTo(5);

		// Repeat same question -> 0 XP
		var practiceRepeat = mcqService.submitSingleAnswer(student.getEmail(), q1.getId(), "A");
		assertThat(practiceRepeat.xpAwarded()).isEqualTo(0);

		// Quiz with q2 (correct B) and q3 (unanswered!)
		var createdQuiz = mcqService.createAttempt(
				student.getEmail(),
				new McqAttemptCreateRequest("dbms", dbmsTopic != null ? dbmsTopic.getSlug() : null, List.of(q2.getId(), q3.getId()))
		);
		var submittedQuiz = mcqService.submitAttempt(
				student.getEmail(),
				createdQuiz.attemptId(),
				new McqAttemptSubmitRequest(List.of(new McqAttemptAnswerItemRequest(q2.getId(), "B")))
		);
		assertThat(submittedQuiz.xpAwarded()).isEqualTo(5);

		// Active (unsubmitted) quiz -> answer keys MUST be redacted in admin inspect!
		var activeQuiz = mcqService.createAttempt(
				student.getEmail(),
				new McqAttemptCreateRequest("dbms", dbmsTopic != null ? dbmsTopic.getSlug() : null, List.of(q3.getId()))
		);

		// 3. SQL challenge first solve (+15 XP)
		SqlChallenge sqlCh = new SqlChallenge();
		sqlCh.setSubject(dbmsSubj);
		sqlCh.setSlug("admin-prof-sql-" + suffix);
		sqlCh.setTitle("Admin Profile SQL " + suffix);
		sqlCh.setDifficulty(Difficulty.EASY);
		sqlCh.setStatement("SELECT 1;");
		sqlCh.setChallengeMode(SqlChallengeMode.QUERY);
		sqlCh.setSchemaSql("CREATE TABLE t(id INT);");
		sqlCh.setXpReward(15);
		sqlCh.setPublished(true);
		SqlChallenge savedSql = sqlChallengeRepository.saveAndFlush(sqlCh);
		sqlSubmissionPersistenceService.recordEvaluatedSubmission(
				student.getId(), savedSql, "SELECT 1;", SqlSubmissionVerdict.ACCEPTED, 2, 2, null, 10, null
		);

		// Reload authoritative XP
		User refreshed = userRepository.findById(student.getId()).orElseThrow();
		int expectedTotalXp = probXp + 5 + 5 + 15;
		assertThat(refreshed.getTotalXp()).isEqualTo(expectedTotalXp);

		// 4. Verify live XP ledger prevents duplicates & matches balance
		List<XpTransaction> txs = xpTransactionRepository.findAll().stream()
				.filter(x -> x.getUser().getId().equals(student.getId())).toList();
		assertThat(txs).hasSize(4); // 1 coding + 1 mcq practice + 1 mcq quiz + 1 sql
		assertThat(txs.stream().mapToInt(XpTransaction::getXpAmount).sum()).isEqualTo(expectedTotalXp);

		// 5. Parity check: Student Profile stats vs Admin Overview
		ProfileStatsResponse studentStats = profileStatsService.getMyStats(student.getEmail());
		AdminStudentProfileOverviewResponse adminOverview = adminStudentProfileService.getOverview(student.getId());
		assertThat(adminOverview.totalXp()).isEqualTo(studentStats.totalXp());
		assertThat(adminOverview.totalSolvedCodingProblems()).isEqualTo(studentStats.solvedCount());
		assertThat(adminOverview.totalCodingSubmissions()).isEqualTo(studentStats.totalSubmissions());
		assertThat(adminOverview.acceptedCodingSubmissions()).isEqualTo(studentStats.acceptedSubmissions());
		assertThat(adminOverview.failedCodingSubmissions()).isEqualTo(1L);
		assertThat(adminOverview.codingXp()).isEqualTo(studentStats.codingXp());
		assertThat(adminOverview.mcqXp()).isEqualTo(studentStats.mcqXp());
		assertThat(adminOverview.sqlXp()).isEqualTo(studentStats.sqlXp());
		assertThat(adminOverview.liveLedgerXp()).isEqualTo(expectedTotalXp);
		assertThat(adminOverview.verifiedHistoricalXp()).isEqualTo(0);
		assertThat(adminOverview.unattributedXpDelta()).isEqualTo(0);
		assertThat(adminOverview.totalMcqPracticeAttempts()).isEqualTo(2L);
		assertThat(adminOverview.totalMcqQuizAttempts()).isEqualTo(2L);
		assertThat(adminOverview.completedMcqQuizzes()).isEqualTo(1L);
		assertThat(adminOverview.mockTestFeatureAvailable()).isFalse();
		assertThat(adminOverview.completedMockTests()).isEqualTo(0L);
		assertThat(adminOverview.subjectsPracticedCount()).isEqualTo(2);

		// 6. XP History endpoint
		AdminXpHistoryResponse xpHist = adminStudentProfileService.getXpHistory(student.getId(), 0, 20, null, null, null, null);
		assertThat(xpHist.userBalanceXp()).isEqualTo(expectedTotalXp);
		assertThat(xpHist.liveLedgerXp()).isEqualTo(expectedTotalXp);
		assertThat(xpHist.accountedTotalXp()).isEqualTo(expectedTotalXp);
		assertThat(xpHist.unattributedXpDelta()).isEqualTo(0);
		assertThat(xpHist.xpByActivityType()).containsKeys("CODING_SOLVE", "MCQ_PRACTICE_SOLVE", "MCQ_QUIZ_SOLVE", "SQL_SOLVE");
		assertThat(xpHist.xpBySubject()).containsKeys("Java", "Database Management Systems");

		// 7. Coding Activity distinguishes unique first solve vs repeat AC vs failed
		PagedResponse<AdminCodingActivityItemResponse> coding = adminStudentProfileService.getCodingActivity(
				student.getId(), 0, 15, null, "java", null, null, false);
		assertThat(coding.totalElements()).isEqualTo(3);
		assertThat(coding.items().stream().filter(AdminCodingActivityItemResponse::firstAcceptedSolve)).hasSize(1);
		assertThat(coding.items()).allSatisfy(i -> assertThat(i.testCaseCountsRecorded()).isFalse());

		PagedResponse<AdminCodingActivityItemResponse> firstOnly = adminStudentProfileService.getCodingActivity(
				student.getId(), 0, 15, null, null, null, null, true);
		assertThat(firstOnly.totalElements()).isEqualTo(1);

		// 8. MCQ History separates PRACTICE vs QUIZ & tracks exact unanswered count
		PagedResponse<AdminMcqAttemptItemResponse> quizzes = adminStudentProfileService.getMcqHistory(
				student.getId(), 0, 15, "QUIZ", "COMPLETED", null);
		assertThat(quizzes.totalElements()).isEqualTo(1);
		AdminMcqAttemptItemResponse quizRow = quizzes.items().get(0);
		assertThat(quizRow.totalQuestions()).isEqualTo(2);
		assertThat(quizRow.correctCount()).isEqualTo(1);
		assertThat(quizRow.unansweredCount()).isEqualTo(1);
		assertThat(quizRow.answeredIncorrectCount()).isEqualTo(0);

		// Completed attempt shows answer keys; active attempt REDACTS answer keys!
		AdminMcqAttemptDetailResponse completedDetail = adminStudentProfileService.getMcqAttemptDetail(
				student.getId(), createdQuiz.attemptId());
		assertThat(completedDetail.answerKeysRedacted()).isFalse();
		assertThat(completedDetail.questions()).allSatisfy(q -> assertThat(q.correctOption()).isNotNull());

		AdminMcqAttemptDetailResponse activeDetail = adminStudentProfileService.getMcqAttemptDetail(
				student.getId(), activeQuiz.attemptId());
		assertThat(activeDetail.answerKeysRedacted()).isTrue();
		assertThat(activeDetail.questions()).allSatisfy(q -> {
			assertThat(q.correctOption()).isNull();
			assertThat(q.explanation()).isNull();
			assertThat(q.correct()).isNull();
		});

		// Cross-user attempt isolation
		assertThatThrownBy(() -> adminStudentProfileService.getMcqAttemptDetail(emptyStudent.getId(), createdQuiz.attemptId()))
				.isInstanceOf(ResourceNotFoundException.class);

		// Mock tests endpoint honest unavailable state
		AdminMockTestsResponse mocks = adminStudentProfileService.getMockTests(student.getId(), 0, 10);
		assertThat(mocks.available()).isFalse();
		assertThat(mocks.items()).isEmpty();

		// 9. Subject progress accuracy
		List<AdminSubjectProgressItemResponse> subjProg = adminStudentProfileService.getSubjectProgress(student.getId());
		AdminSubjectProgressItemResponse javaProg = subjProg.stream()
				.filter(s -> s.subjectSlug().equals("java")).findFirst().orElseThrow();
		assertThat(javaProg.uniqueProblemsSolved()).isEqualTo(1);
		assertThat(javaProg.totalSubmissions()).isEqualTo(3);
		assertThat(javaProg.acceptedSubmissions()).isEqualTo(2);
		assertThat(javaProg.codingXp()).isEqualTo(probXp);
		assertThat(javaProg.lastActivityAt()).isNotNull();

		AdminSubjectProgressItemResponse dbmsProg = subjProg.stream()
				.filter(s -> s.subjectSlug().equals("dbms")).findFirst().orElseThrow();
		assertThat(dbmsProg.mcqSolvedQuestions()).isEqualTo(2);
		assertThat(dbmsProg.mcqCompletedQuizzes()).isEqualTo(1);
		assertThat(dbmsProg.sqlSolvedCount()).isEqualTo(1);
		assertThat(dbmsProg.totalXpFromSubject()).isEqualTo(25);

		// 10. Timeline chronological order & category filters
		AdminActivityTimelineResponse timeline = adminStudentProfileService.getActivityTimeline(
				student.getId(), 0, 50, null, null, null);
		assertThat(timeline.items().size()).isGreaterThanOrEqualTo(10);
		for (int i = 1; i < timeline.items().size(); i++) {
			Instant prev = timeline.items().get(i - 1).occurredAt();
			Instant curr = timeline.items().get(i).occurredAt();
			if (prev != null && curr != null) {
				assertThat(!prev.isBefore(curr)).isTrue();
			}
		}

		// 11. Empty student clean states
		AdminStudentProfileOverviewResponse emptyOv = adminStudentProfileService.getOverview(emptyStudent.getId());
		assertThat(emptyOv.totalXp()).isEqualTo(0);
		assertThat(emptyOv.totalCodingSubmissions()).isEqualTo(0);
		assertThat(emptyOv.totalMcqPracticeAttempts()).isEqualTo(0);
		assertThat(emptyOv.subjectsPracticedCount()).isEqualTo(0);
		assertThat(emptyOv.unattributedXpDelta()).isEqualTo(0);

		// 12. Pagination with 25 extra submissions
		for (int i = 0; i < 25; i++) {
			submissionPersistenceService.recordEvaluatedSubmission(student, javaProb, ExecutionLanguage.JAVA, "x" + i, wa);
		}
		PagedResponse<AdminCodingActivityItemResponse> p0 = adminStudentProfileService.getCodingActivity(
				student.getId(), 0, 10, null, null, null, null, false);
		PagedResponse<AdminCodingActivityItemResponse> p2 = adminStudentProfileService.getCodingActivity(
				student.getId(), 2, 10, null, null, null, null, false);
		assertThat(p0.totalElements()).isEqualTo(28);
		assertThat(p0.items()).hasSize(10);
		assertThat(p0.hasNext()).isTrue();
		assertThat(p2.items()).hasSize(8);
		assertThat(p2.hasNext()).isFalse();
		assertThat(p2.hasPrevious()).isTrue();
	}

	@Test
	void surfacesPreLedgerHistoricalSolvesAndReportsUnattributedXpDeltaHonestly() {
		String suffix = UUID.randomUUID().toString().substring(0, 6);
		User legacy = createStudent("legacy-" + suffix + "@test.local", "legacy_" + suffix);
		legacy.setTotalXp(99); // Intentionally includes 89 unattributed XP to test integrity notice
		userRepository.saveAndFlush(legacy);

		Problem prob = problemRepository.findBySlugIgnoreCase("two-sum").orElseThrow();
		// Insert submission + solve directly WITHOUT calling xpLedgerService (simulating pre-V17 record!)
		Submission sub = new Submission();
		sub.setUser(legacy);
		sub.setProblem(prob);
		sub.setLanguage("java");
		sub.setSourceCode("ok");
		sub.setVerdict(SubmissionVerdict.ACCEPTED);
		sub.setXpAwarded(10);
		Submission savedSub = submissionRepository.saveAndFlush(sub);
		UserProblemSolve solve = new UserProblemSolve();
		solve.setUser(legacy);
		solve.setProblem(prob);
		solve.setAcceptedSubmission(savedSub);
		solve.setXpAwarded(10);
		UserProblemSolve savedSolve = solveRepository.saveAndFlush(solve);

		AdminXpHistoryResponse hist = adminStudentProfileService.getXpHistory(legacy.getId(), 0, 20, null, null, null, null);
		assertThat(hist.userBalanceXp()).isEqualTo(99);
		assertThat(hist.liveLedgerXp()).isEqualTo(0);
		assertThat(hist.verifiedHistoricalXp()).isEqualTo(10);
		assertThat(hist.accountedTotalXp()).isEqualTo(10);
		assertThat(hist.unattributedXpDelta()).isEqualTo(89);
		assertThat(hist.items()).hasSize(1);
		assertThat(hist.items().get(0).origin()).isEqualTo("VERIFIED_HISTORICAL_SOURCE");

		// Duplicate ledger idempotency check inside a transaction (MANDATORY propagation)
		TransactionTemplate txTemplate = new TransactionTemplate(transactionManager);
		Boolean firstInsert = txTemplate.execute(status -> xpLedgerService.recordSolveXp(
				legacy, prob.getSubject(), XpLedgerService.ACTIVITY_CODING_SOLVE,
				XpLedgerService.SOURCE_PROBLEM_SOLVE, savedSolve.getId(),
				"PROBLEM", prob.getId(), prob.getSlug(), prob.getTitle(),
				10, "Solved " + prob.getTitle(), Instant.now()
		));
		Boolean duplicateInsert = txTemplate.execute(status -> xpLedgerService.recordSolveXp(
				legacy, prob.getSubject(), XpLedgerService.ACTIVITY_CODING_SOLVE,
				XpLedgerService.SOURCE_PROBLEM_SOLVE, savedSolve.getId(),
				"PROBLEM", prob.getId(), prob.getSlug(), prob.getTitle(),
				10, "Solved " + prob.getTitle(), Instant.now()
		));
		assertThat(firstInsert).isTrue();
		assertThat(duplicateInsert).isFalse();
	}

	private User createStudent(String email, String username) {
		User u = new User();
		u.setEmail(email);
		u.setUsername(username);
		u.setFullName("Test Student " + username);
		u.setPasswordHash("$2a$10$dummyhash");
		u.setRole(UserRole.STUDENT);
		u.setActive(true);
		u.setTotalXp(0);
		return userRepository.saveAndFlush(u);
	}

	private McqQuestion createMcq(Subject s, Topic t, McqOption correct, int xp, String text) {
		McqQuestion q = new McqQuestion();
		q.setSubject(s);
		q.setTopic(t);
		q.setDifficulty(Difficulty.EASY);
		q.setQuestionText(text);
		q.setOptionA("A");
		q.setOptionB("B");
		q.setOptionC("C");
		q.setOptionD("D");
		q.setCorrectOption(correct);
		q.setExplanation("Because " + correct);
		q.setXpReward(xp);
		q.setPublished(true);
		return mcqQuestionRepository.saveAndFlush(q);
	}
}
