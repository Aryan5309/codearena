package com.codearena.service.sql;

import com.codearena.dto.AdminSqlChallengeDetailResponse;
import com.codearena.dto.AdminSqlChallengeRequest;
import com.codearena.dto.AdminSqlTestCaseRequest;
import com.codearena.dto.AdminSqlValidateRequest;
import com.codearena.dto.AdminSqlValidationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.SqlChallengeDetailResponse;
import com.codearena.dto.SqlChallengeSummaryResponse;
import com.codearena.dto.SqlSubmissionHistoryResponse;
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
import com.codearena.entity.UserMcqSolve;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.McqQuestionRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.repository.UserMcqSolveRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import com.codearena.service.AdminAuditService;
import com.codearena.service.ProfileStatsService;
import com.codearena.service.TopicService;
import com.codearena.service.sql.SqlSubmissionPersistenceService.PersistedSqlOutcome;
import com.codearena.service.sql.runner.DeterministicMockSqlRunnerClient;
import com.codearena.service.sql.runner.DeterministicMockSqlRunnerClient.Scenario;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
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
		TopicService.class,
		AdminSqlChallengeService.class,
		SqlChallengeService.class,
		SqlSubmissionPersistenceService.class,
		ProfileStatsService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage19_sql_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class Stage19SqlFoundationIntegrationTest {

	@Autowired
	private AdminSqlChallengeService adminSqlChallengeService;

	@Autowired
	private SqlChallengeService sqlChallengeService;

	@Autowired
	private SqlSubmissionPersistenceService persistenceService;

	@Autowired
	private ProfileStatsService profileStatsService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private TopicRepository topicRepository;

	@Autowired
	private SqlChallengeRepository sqlChallengeRepository;

	@Autowired
	private UserSqlSolveRepository userSqlSolveRepository;

	@Autowired
	private AdminAuditLogRepository auditLogRepository;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private SubmissionRepository submissionRepository;

	@Autowired
	private UserProblemSolveRepository userProblemSolveRepository;

	@Autowired
	private McqQuestionRepository mcqQuestionRepository;

	@Autowired
	private UserMcqSolveRepository userMcqSolveRepository;

	private User admin;
	private User studentA;
	private User studentB;
	private Subject dbmsSubject;
	private Topic publishedTopic;
	private Topic unpublishedTopic;

	@BeforeEach
	void setUp() {
		String suffix = String.valueOf(System.nanoTime());

		admin = saveUser("admin-" + suffix + "@codearena.edu", "adm_" + suffix, UserRole.ADMIN);
		studentA = saveUser("a-" + suffix + "@codearena.edu", "sta_" + suffix, UserRole.STUDENT);
		studentB = saveUser("b-" + suffix + "@codearena.edu", "stb_" + suffix, UserRole.STUDENT);

		dbmsSubject = subjectRepository.findBySlugAndActiveTrue("dbms").orElseThrow();

		Topic pub = new Topic();
		pub.setSubject(dbmsSubject);
		pub.setName("SQL Pub " + suffix);
		pub.setSlug("sql-pub-" + suffix);
		pub.setDisplayOrder(1);
		pub.setPublished(true);
		publishedTopic = topicRepository.save(pub);

		Topic unpub = new Topic();
		unpub.setSubject(dbmsSubject);
		unpub.setName("SQL Hidden " + suffix);
		unpub.setSlug("sql-unpub-" + suffix);
		unpub.setDisplayOrder(2);
		unpub.setPublished(false);
		unpublishedTopic = topicRepository.save(unpub);
	}

	@Test
	void adminCrudAuditPublishGuardAndStudentVisibilityWorkEndToEnd() {
		String slug = "select-emp-" + System.nanoTime();
		AdminSqlChallengeDetailResponse created = adminSqlChallengeService.createChallenge(
				admin.getEmail(),
				new AdminSqlChallengeRequest(
						dbmsSubject.getId(), publishedTopic.getId(), slug, "Select Employees",
						Difficulty.EASY, "Return all employee names.", SqlChallengeMode.QUERY,
						"CREATE TABLE employees (id INT PRIMARY KEY, name VARCHAR(50));",
						"{\"tables\":[{\"name\":\"employees\",\"columns\":[\"id\",\"name\"]}]}",
						"SELECT name FROM employees;", "Simple SELECT projection.",
						false, false, 2000, 500, 20, 1
				)
		);
		assertThat(created.published()).isFalse();

		// Cannot publish without a sample test case
		assertThatThrownBy(() -> adminSqlChallengeService.setPublished(admin.getEmail(), created.id(), true))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("sample test case");

		// Add 1 sample and 1 hidden test case
		adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(), new AdminSqlTestCaseRequest(
				"Sample", "INSERT INTO employees VALUES (1, 'Alice');", null,
				"{\"columns\":[\"name\"],\"rows\":[[\"Alice\"]]}", true, 0
		));
		adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(), new AdminSqlTestCaseRequest(
				"Hidden", "INSERT INTO employees VALUES (2, 'Bob');", null,
				"{\"columns\":[\"name\"],\"rows\":[[\"Bob\"]]}", false, 1
		));

		// Unpublished challenge is hidden from students
		assertThatThrownBy(() -> sqlChallengeService.getPublishedChallenge(studentA.getEmail(), slug))
				.isInstanceOf(ResourceNotFoundException.class);

		// Publish succeeds and records audit trail
		AdminSqlChallengeDetailResponse published = adminSqlChallengeService.setPublished(admin.getEmail(), created.id(), true);
		assertThat(published.published()).isTrue();
		assertThat(auditLogRepository.count()).isGreaterThanOrEqualTo(4);

		// Student sees ONLY the sample test case
		SqlChallengeDetailResponse detail = sqlChallengeService.getPublishedChallenge(studentA.getEmail(), slug);
		assertThat(detail.sampleTestCases()).hasSize(1);
		assertThat(detail.sampleTestCases().get(0).name()).isEqualTo("Sample");

		// Execution remains strictly disabled
		assertThatThrownBy(() -> sqlChallengeService.ensureExecutionEnabled(studentA.getEmail(), slug))
				.isInstanceOf(ExecutionUnavailableException.class);

		// Challenge linked to an unpublished topic is hidden from student listing & detail
		String hiddenTopicSlug = "hidden-topic-sql-" + System.nanoTime();
		AdminSqlChallengeDetailResponse hidden = adminSqlChallengeService.createChallenge(
				admin.getEmail(),
				new AdminSqlChallengeRequest(
						dbmsSubject.getId(), unpublishedTopic.getId(), hiddenTopicSlug, "Hidden Topic SQL",
						Difficulty.MEDIUM, "Hidden.", SqlChallengeMode.QUERY,
						"CREATE TABLE t (id INT);", null, null, null,
						false, false, 2000, 500, 25, 2
				)
		);
		adminSqlChallengeService.addTestCase(admin.getEmail(), hidden.id(), new AdminSqlTestCaseRequest(
				"Sample", "INSERT INTO t VALUES (1);", null,
				"{\"columns\":[\"id\"],\"rows\":[[1]]}", true, 0
		));
		adminSqlChallengeService.setPublished(admin.getEmail(), hidden.id(), true);

		PagedResponse<SqlChallengeSummaryResponse> list = sqlChallengeService.listPublishedChallenges(
				studentA.getEmail(), "dbms", null, null, 0, 50
		);
		assertThat(list.items()).extracting(SqlChallengeSummaryResponse::slug).contains(slug);
		assertThat(list.items()).extracting(SqlChallengeSummaryResponse::slug).doesNotContain(hiddenTopicSlug);
		assertThatThrownBy(() -> sqlChallengeService.getPublishedChallenge(studentA.getEmail(), hiddenTopicSlug))
				.isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void dmlChallengeRequiresVerificationQueryOnTestCases() {
		String slug = "dml-update-" + System.nanoTime();
		AdminSqlChallengeDetailResponse created = adminSqlChallengeService.createChallenge(
				admin.getEmail(),
				new AdminSqlChallengeRequest(
						dbmsSubject.getId(), publishedTopic.getId(), slug, "Raise Salaries",
						Difficulty.MEDIUM, "Update salaries.", SqlChallengeMode.DML,
						"CREATE TABLE emp (id INT, sal INT);", null, null, null,
						true, false, 2000, 500, 30, 1
				)
		);

		assertThatThrownBy(() -> adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(),
				new AdminSqlTestCaseRequest(
						"Sample", "INSERT INTO emp VALUES (1, 100);", null,
						"{\"columns\":[\"id\",\"sal\"],\"rows\":[[1,110]]}", true, 0
				)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("verificationQuery");
	}

	@Test
	void firstSolveXpProtectionSubmissionOwnershipAndXpIsolation() {
		String slug = "xp-sql-" + System.nanoTime();
		AdminSqlChallengeDetailResponse created = adminSqlChallengeService.createChallenge(
				admin.getEmail(),
				new AdminSqlChallengeRequest(
						dbmsSubject.getId(), publishedTopic.getId(), slug, "XP SQL Challenge",
						Difficulty.HARD, "Compute totals.", SqlChallengeMode.QUERY,
						"CREATE TABLE t (id INT);", null, null, null,
						false, false, 2000, 500, 40, 1
				)
		);
		adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(), new AdminSqlTestCaseRequest(
				"Sample", "INSERT INTO t VALUES (1);", null,
				"{\"columns\":[\"id\"],\"rows\":[[1]]}", true, 0
		));
		adminSqlChallengeService.setPublished(admin.getEmail(), created.id(), true);
		SqlChallenge challenge = sqlChallengeRepository.findById(created.id()).orElseThrow();

		// Unverified ACCEPTED with 0 tests rejected
		assertThatThrownBy(() -> persistenceService.recordEvaluatedSubmission(
				studentA.getId(), challenge, "SELECT 1;", SqlSubmissionVerdict.ACCEPTED, 0, 0, null, 10, null
		)).isInstanceOf(IllegalArgumentException.class);

		// Failed submission awards 0 XP
		PersistedSqlOutcome wrong = persistenceService.recordEvaluatedSubmission(
				studentA.getId(), challenge, "SELECT 2;", SqlSubmissionVerdict.WRONG_ANSWER, 0, 2, 1, 15, "Mismatch"
		);
		assertThat(wrong.xpAwarded()).isZero();
		assertThat(wrong.newlySolved()).isFalse();

		// First ACCEPTED submission awards 40 XP once
		PersistedSqlOutcome firstAccept = persistenceService.recordEvaluatedSubmission(
				studentA.getId(), challenge, "SELECT id FROM t;", SqlSubmissionVerdict.ACCEPTED, 2, 2, null, 12, null
		);
		assertThat(firstAccept.xpAwarded()).isEqualTo(40);
		assertThat(firstAccept.newlySolved()).isTrue();

		// Duplicate ACCEPTED submission awards 0 XP
		PersistedSqlOutcome secondAccept = persistenceService.recordEvaluatedSubmission(
				studentA.getId(), challenge, "SELECT id FROM t;", SqlSubmissionVerdict.ACCEPTED, 2, 2, null, 11, null
		);
		assertThat(secondAccept.xpAwarded()).isZero();
		assertThat(secondAccept.newlySolved()).isFalse();
		assertThat(userSqlSolveRepository.countByUserId(studentA.getId())).isEqualTo(1L);

		// Seed coding XP (25) and MCQ XP (10) on studentA and verify strict isolation
		Problem codingProblem = problemRepository.findAll().stream().findFirst().orElseThrow();
		Submission codingSub = new Submission();
		codingSub.setUser(studentA);
		codingSub.setProblem(codingProblem);
		codingSub.setLanguage("java");
		codingSub.setSourceCode("class Solution {}");
		codingSub.setVerdict(SubmissionVerdict.ACCEPTED);
		codingSub.setXpAwarded(25);
		codingSub = submissionRepository.save(codingSub);

		UserProblemSolve codingSolve = new UserProblemSolve();
		codingSolve.setUser(studentA);
		codingSolve.setProblem(codingProblem);
		codingSolve.setAcceptedSubmission(codingSub);
		codingSolve.setXpAwarded(25);
		userProblemSolveRepository.save(codingSolve);

		McqQuestion mcq = new McqQuestion();
		mcq.setSubject(dbmsSubject);
		mcq.setTopic(publishedTopic);
		mcq.setDifficulty(Difficulty.EASY);
		mcq.setQuestionText("Q?");
		mcq.setOptionA("A");
		mcq.setOptionB("B");
		mcq.setOptionC("C");
		mcq.setOptionD("D");
		mcq.setCorrectOption(McqOption.A);
		mcq.setExplanation("Exp");
		mcq.setXpReward(10);
		mcq.setPublished(true);
		mcq = mcqQuestionRepository.save(mcq);

		UserMcqSolve mcqSolve = new UserMcqSolve();
		mcqSolve.setUser(studentA);
		mcqSolve.setQuestion(mcq);
		mcqSolve.setXpAwarded(10);
		mcqSolve.setSolvedAt(Instant.now());
		userMcqSolveRepository.save(mcqSolve);

		ProfileStatsResponse stats = profileStatsService.getMyStats(studentA.getEmail());
		assertThat(stats.sqlXp()).isEqualTo(40);
		assertThat(stats.codingXp()).isEqualTo(25);
		assertThat(stats.mcqXp()).isEqualTo(10);
		assertThat(stats.sqlSolvedCount()).isEqualTo(1L);
		assertThat(stats.sqlSubmissionCount()).isEqualTo(3L);
		assertThat(stats.sqlAccuracyPercent()).isEqualTo(66.7);

		// Ownership isolation: studentB sees 0 submissions for this challenge
		List<SqlSubmissionHistoryResponse> historyA = sqlChallengeService.getMySubmissions(studentA.getEmail(), slug);
		List<SqlSubmissionHistoryResponse> historyB = sqlChallengeService.getMySubmissions(studentB.getEmail(), slug);
		assertThat(historyA).hasSize(3);
		assertThat(historyB).isEmpty();

		// Audit Gap G4: After unpublishing, discovery & new execution are blocked,
		// while owner (studentA) STILL sees their historical submissions (and studentB sees none).
		adminSqlChallengeService.setPublished(admin.getEmail(), created.id(), false);
		assertThat(sqlChallengeService.listPublishedChallenges(studentA.getEmail(), "dbms", null, null, 0, 50).items())
				.extracting(SqlChallengeSummaryResponse::slug)
				.doesNotContain(slug);
		assertThatThrownBy(() -> sqlChallengeService.ensureExecutionEnabled(studentA.getEmail(), slug))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThat(sqlChallengeService.getMySubmissions(studentA.getEmail(), slug)).hasSize(3);
		assertThat(sqlChallengeService.getMySubmissions(studentB.getEmail(), slug)).isEmpty();
	}

	@Test
	void adminValidationFailsClosedWhenDisabledAuditsAttemptsAndAwardsNoXp() {
		String slug = "val-sql-" + System.nanoTime();
		AdminSqlChallengeDetailResponse created = adminSqlChallengeService.createChallenge(
				admin.getEmail(),
				new AdminSqlChallengeRequest(
						dbmsSubject.getId(), publishedTopic.getId(), slug, "Validation Test SQL",
						Difficulty.EASY, "Return mock columns.", SqlChallengeMode.QUERY,
						"CREATE TABLE employees (id BIGINT, name VARCHAR(50), salary DECIMAL(10,2), active BOOLEAN);",
						null, null, null, false, false, 2000, 500, 25, 1
				)
		);

		// Audit Gap G2: reject duplicate column names on admin test-case creation
		assertThatThrownBy(() -> adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(),
				new AdminSqlTestCaseRequest(
						"Bad", "INSERT INTO employees VALUES (1, 'Alice', 75000.50, TRUE);", null,
						"{\"columns\":[\"id\",\"ID\"],\"rows\":[[1,2]]}", true, 0
				)))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Duplicate column");

		adminSqlChallengeService.addTestCase(admin.getEmail(), created.id(), new AdminSqlTestCaseRequest(
				"Sample", "INSERT INTO employees VALUES (1, 'Alice', 75000.50, TRUE);", null,
				"""
				{"columns":["id","name","salary","active"],"rows":[[1,"Alice",75000.50,true],[2,"",null,false]]}
				""",
				true, 0
		));

		long auditBefore = auditLogRepository.count();

		// Audit Gap G5: default disabled runner returns 503 ExecutionUnavailableException and still audits attempt
		assertThatThrownBy(() -> adminSqlChallengeService.validateChallenge(
				admin.getEmail(), created.id(), new AdminSqlValidateRequest("SELECT * FROM employees;")
		)).isInstanceOf(ExecutionUnavailableException.class);
		assertThat(auditLogRepository.count()).isEqualTo(auditBefore + 1);
		assertThat(userSqlSolveRepository.countByUserId(admin.getId())).isZero();

		// With an injected test-only mock runner, verify full validate comparison works & awards zero XP
		AdminSqlChallengeService withMockRunner = new AdminSqlChallengeService(
				sqlChallengeRepository,
				org.springframework.test.util.ReflectionTestUtils.getField(adminSqlChallengeService, "testCaseRepository") instanceof com.codearena.repository.SqlTestCaseRepository repo ? repo : null,
				subjectRepository,
				org.springframework.test.util.ReflectionTestUtils.getField(adminSqlChallengeService, "topicService") instanceof TopicService ts ? ts : null,
				org.springframework.test.util.ReflectionTestUtils.getField(adminSqlChallengeService, "adminAuditService") instanceof AdminAuditService aas ? aas : null,
				new ObjectMapper(),
				new DeterministicMockSqlRunnerClient(Scenario.SUCCESS_SELECT),
				true
		);
		AdminSqlValidationResponse val = withMockRunner.validateChallenge(
				admin.getEmail(), created.id(), new AdminSqlValidateRequest("SELECT id, name, salary, active FROM employees;")
		);
		assertThat(val.valid()).isTrue();
		assertThat(val.verdict()).isEqualTo("ACCEPTED");
		assertThat(val.passedCount()).isEqualTo(1);
		assertThat(userSqlSolveRepository.countByUserId(admin.getId())).isZero();
	}

	private User saveUser(String email, String username, UserRole role) {
		User user = new User();
		user.setFullName(username);
		user.setUsername(username);
		user.setEmail(email);
		user.setPasswordHash("$2a$10$abcdefghijklmnopqrstuv");
		user.setRole(role);
		user.setActive(true);
		user.setTotalXp(0);
		return userRepository.save(user);
	}
}
