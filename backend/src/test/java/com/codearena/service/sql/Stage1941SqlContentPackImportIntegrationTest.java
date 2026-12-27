package com.codearena.service.sql;

import com.codearena.dto.AdminSqlChallengeDetailResponse;
import com.codearena.dto.AdminSqlChallengeSummaryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.SqlChallengeDetailResponse;
import com.codearena.dto.SqlChallengeSummaryResponse;
import com.codearena.dto.SqlContentImportReport;
import com.codearena.dto.SqlContentImportReport.Outcome;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlSubmissionVerdict;
import com.codearena.entity.SqlTestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SqlSubmissionRepository;
import com.codearena.repository.SqlTestCaseRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.repository.UserRepository;
import com.codearena.repository.UserSqlSolveRepository;
import com.codearena.service.AdminAuditService;
import com.codearena.service.TopicService;
import com.codearena.service.sql.SqlContentPackImportService.DatabaseIdentity;
import com.fasterxml.jackson.databind.ObjectMapper;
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
		SqlContentPackImportService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage1941_import_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class Stage1941SqlContentPackImportIntegrationTest {

	@Autowired
	private SqlContentPackImportService importService;

	@Autowired
	private SqlChallengeService studentSqlService;

	@Autowired
	private AdminSqlChallengeService adminSqlService;

	@Autowired
	private SqlSubmissionPersistenceService submissionPersistenceService;

	@Autowired
	private SqlChallengeRepository challengeRepository;

	@Autowired
	private SqlTestCaseRepository testCaseRepository;

	@Autowired
	private SqlSubmissionRepository submissionRepository;

	@Autowired
	private UserSqlSolveRepository solveRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private TopicRepository topicRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private AdminAuditLogRepository auditLogRepository;

	private User admin;
	private User student;

	@BeforeEach
	void setUp() {
		solveRepository.deleteAll();
		submissionRepository.deleteAll();
		testCaseRepository.deleteAll();
		challengeRepository.deleteAll();
		auditLogRepository.deleteAll();

		admin = userRepository.findByEmailIgnoreCase("admin-1941@codearena.test")
				.orElseGet(() -> createUser("admin-1941@codearena.test", "admin1941", UserRole.ADMIN));
		student = userRepository.findByEmailIgnoreCase("student-1941@codearena.test")
				.orElseGet(() -> createUser("student-1941@codearena.test", "student1941", UserRole.STUDENT));
	}

	@Test
	void safetyGuardRefusesTiDbRemoteHostsAndProductionProfiles() {
		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/codearena_db?sslMode=VERIFY_IDENTITY",
				"MySQL",
				"8.0.11-TiDB-v8.5.3-serverless",
				"codearena_db",
				new String[0]
		)).isInstanceOf(IllegalStateException.class).hasMessageContaining("TiDB");

		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://localhost:3306/codearena_db",
				"MySQL",
				"8.0.11-TiDB-v8.5.3",
				"codearena_db",
				new String[0]
		)).isInstanceOf(IllegalStateException.class).hasMessageContaining("TiDB");

		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://db.internal.example.com:3306/codearena_db",
				"MySQL",
				"8.0.36",
				"codearena_db",
				new String[0]
		)).isInstanceOf(IllegalStateException.class).hasMessageContaining("not a verified local");

		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://localhost:3306/codearena_db",
				"MySQL",
				"8.0.36",
				"codearena_db",
				new String[] {"prod"}
		)).isInstanceOf(IllegalStateException.class).hasMessageContaining("prod");

		DatabaseIdentity localMysql = SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://127.0.0.1:3306/codearena_local?useSSL=false",
				"MySQL",
				"8.0.36",
				"codearena_local",
				new String[] {"dev"}
		);
		assertThat(localMysql.productName()).isEqualTo("MySQL");
		assertThat(localMysql.databaseName()).isEqualTo("codearena_local");
	}

	@Test
	void firstImportSecondIdempotentImportConflictPreservationAndStudentSecurity() {
		long dbmsTopicCountBefore = topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(
				subjectRepository.findBySlugIgnoreCase("dbms").orElseThrow().getId()
		).size();

		// 1. FIRST IMPORT
		SqlContentImportReport first = importService.importStage194ContentPack(admin.getEmail());
		assertThat(first.databaseProduct()).isEqualTo("H2");
		assertThat(first.totalInPack()).isEqualTo(30);
		assertThat(first.createdCount()).isEqualTo(27);
		assertThat(first.createdTestCasesCount()).isEqualTo(54);
		assertThat(first.alreadyIdenticalCount()).isEqualTo(0);
		assertThat(first.conflictSkippedCount()).isEqualTo(0);
		assertThat(first.skippedDmlCount()).isEqualTo(3);

		assertThat(challengeRepository.count()).isEqualTo(27);
		assertThat(testCaseRepository.count()).isEqualTo(54);
		assertThat(topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(
				subjectRepository.findBySlugIgnoreCase("dbms").orElseThrow().getId()
		)).hasSize((int) dbmsTopicCountBefore);

		SqlChallenge firstChallenge = challengeRepository.findBySlugIgnoreCase("sql-high-gpa-students").orElseThrow();
		Long originalId = firstChallenge.getId();

		// Seed existing solve + submission + XP to prove re-import preserves history
		int xpBefore = userRepository.findById(student.getId()).orElseThrow().getTotalXp();
		submissionPersistenceService.recordEvaluatedSubmission(
				student.getId(),
				firstChallenge,
				"SELECT student_id, name, gpa FROM students WHERE department = 'CS' AND gpa >= 3.50 ORDER BY gpa DESC, student_id ASC;",
				SqlSubmissionVerdict.ACCEPTED,
				2,
				2,
				null,
				12,
				null
		);
		int xpAfterSolve = userRepository.findById(student.getId()).orElseThrow().getTotalXp();
		assertThat(xpAfterSolve).isEqualTo(xpBefore + firstChallenge.getXpReward());

		// 2. SECOND IMPORT (IDEMPOTENCY)
		SqlContentImportReport second = importService.importStage194ContentPack(admin.getEmail());
		assertThat(second.createdCount()).isEqualTo(0);
		assertThat(second.createdTestCasesCount()).isEqualTo(0);
		assertThat(second.alreadyIdenticalCount()).isEqualTo(27);
		assertThat(second.conflictSkippedCount()).isEqualTo(0);
		assertThat(second.skippedDmlCount()).isEqualTo(3);
		assertThat(challengeRepository.count()).isEqualTo(27);
		assertThat(testCaseRepository.count()).isEqualTo(54);
		assertThat(challengeRepository.findBySlugIgnoreCase("sql-high-gpa-students").orElseThrow().getId())
				.isEqualTo(originalId);
		assertThat(submissionRepository.count()).isEqualTo(1);
		assertThat(solveRepository.count()).isEqualTo(1);
		assertThat(userRepository.findById(student.getId()).orElseThrow().getTotalXp()).isEqualTo(xpAfterSolve);

		// 3. CONFLICT PRESERVATION (admin edits challenge field + test case)
		SqlChallenge adminEdited = challengeRepository.findBySlugIgnoreCase("sql-distinct-customer-cities").orElseThrow();
		adminEdited.setTitle("Custom Admin Title");
		adminEdited.setXpReward(30);
		challengeRepository.save(adminEdited);

		SqlChallenge tcEditedChallenge = challengeRepository.findBySlugIgnoreCase("sql-students-missing-email").orElseThrow();
		SqlTestCase hiddenTc = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(tcEditedChallenge.getId())
				.stream().filter(tc -> !Boolean.TRUE.equals(tc.getSample())).findFirst().orElseThrow();
		hiddenTc.setExpectedResultJson("{\"columns\":[\"student_id\",\"name\",\"department\"],\"rows\":[]}");
		testCaseRepository.save(hiddenTc);

		SqlContentImportReport third = importService.importStage194ContentPack(admin.getEmail());
		assertThat(third.createdCount()).isEqualTo(0);
		assertThat(third.createdTestCasesCount()).isEqualTo(0);
		assertThat(third.alreadyIdenticalCount()).isEqualTo(25);
		assertThat(third.conflictSkippedCount()).isEqualTo(2);
		assertThat(third.skippedDmlCount()).isEqualTo(3);

		assertThat(third.items()).anySatisfy(item -> {
			assertThat(item.slug()).isEqualTo("sql-distinct-customer-cities");
			assertThat(item.outcome()).isEqualTo(Outcome.CONFLICT_SKIPPED);
			assertThat(item.detail()).contains("title").contains("xpReward");
		});
		assertThat(third.items()).anySatisfy(item -> {
			assertThat(item.slug()).isEqualTo("sql-students-missing-email");
			assertThat(item.outcome()).isEqualTo(Outcome.CONFLICT_SKIPPED);
			assertThat(item.detail()).contains("testCase");
		});

		// Verify admin edits were NOT overwritten and zero duplicate test cases were added
		SqlChallenge reloadedEdited = challengeRepository.findBySlugIgnoreCase("sql-distinct-customer-cities").orElseThrow();
		assertThat(reloadedEdited.getTitle()).isEqualTo("Custom Admin Title");
		assertThat(reloadedEdited.getXpReward()).isEqualTo(30);
		assertThat(testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(tcEditedChallenge.getId())).hasSize(2);

		// 4. STUDENT DISCOVERY, FILTERS, AND HIDDEN-DATA SECURITY
		PagedResponse<SqlChallengeSummaryResponse> allStudent =
				studentSqlService.listPublishedChallenges(student.getEmail(), "dbms", null, "ALL", 0, 50);
		assertThat(allStudent.totalElements()).isEqualTo(27);
		assertThat(studentSqlService.listPublishedChallenges(student.getEmail(), "dbms", null, "EASY", 0, 50).totalElements())
				.isEqualTo(6);
		assertThat(studentSqlService.listPublishedChallenges(student.getEmail(), "dbms", null, "MEDIUM", 0, 50).totalElements())
				.isEqualTo(11);
		assertThat(studentSqlService.listPublishedChallenges(student.getEmail(), "dbms", null, "HARD", 0, 50).totalElements())
				.isEqualTo(10);
		assertThat(studentSqlService.listPublishedChallenges(student.getEmail(), "dbms", "joins", "ALL", 0, 50).totalElements())
				.isEqualTo(5);

		// DML challenges are excluded from student discovery
		for (String dmlSlug : List.of(
				"sql-dml-insert-new-student",
				"sql-dml-update-department-salary",
				"sql-dml-delete-cancelled-empty-orders"
		)) {
			assertThatThrownBy(() -> studentSqlService.getPublishedChallenge(student.getEmail(), dmlSlug))
					.isInstanceOf(ResourceNotFoundException.class);
		}

		// Student detail exposes ONLY sample test case(s), never hidden rows/seedSql/referenceQuery
		SqlChallengeDetailResponse detail = studentSqlService.getPublishedChallenge(student.getEmail(), "sql-high-gpa-students");
		assertThat(detail.solved()).isTrue();
		assertThat(detail.sampleTestCases()).hasSize(1);
		assertThat(detail.sampleTestCases().get(0).name()).isEqualTo("Sample Dataset");
		assertThat(detail.starterQuery()).isNotBlank();
		assertThat(detail.schemaSummaryJson()).contains("students");

		// Admin detail sees BOTH sample and hidden test cases
		PagedResponse<AdminSqlChallengeSummaryResponse> adminList =
				adminSqlService.searchChallenges(null, null, null, null, null, 0, 50);
		assertThat(adminList.totalElements()).isEqualTo(27);
		AdminSqlChallengeDetailResponse adminDetail = adminSqlService.getChallengeDetail(originalId);
		assertThat(adminDetail.testCases()).hasSize(2);

		// SQL execution still fails closed while SQL_RUNNER_ENABLED=false
		assertThatThrownBy(() -> studentSqlService.ensureExecutionEnabled(student.getEmail(), "sql-high-gpa-students"))
				.isInstanceOf(ExecutionUnavailableException.class);

		// Audit log recorded for all 3 import runs
		assertThat(auditLogRepository.findAll()).hasSize(3);
	}

	private User createUser(String email, String username, UserRole role) {
		User u = new User();
		u.setEmail(email);
		u.setUsername(username);
		u.setFullName(username);
		u.setPasswordHash("hashed");
		u.setRole(role);
		u.setActive(true);
		return userRepository.save(u);
	}
}
