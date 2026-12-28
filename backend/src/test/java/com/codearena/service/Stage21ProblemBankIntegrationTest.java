package com.codearena.service;

import com.codearena.dto.ProblemBankImportReport;
import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.Stage21ImportReport;
import com.codearena.dto.Stage21ImportReport.Outcome;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.ProblemMetadataRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.sql.SqlContentPackImportService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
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
		Stage20ProblemBankImportService.class,
		Stage21ProblemBankImportService.class,
		ProblemService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage21_bank_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class Stage21ProblemBankIntegrationTest {

	@Autowired
	private Stage20ProblemBankImportService stage20ImportService;

	@Autowired
	private Stage21ProblemBankImportService stage21ImportService;

	@Autowired
	private ProblemService problemService;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private ProblemMetadataRepository problemMetadataRepository;

	@Autowired
	private TestCaseRepository testCaseRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private AdminAuditLogRepository auditLogRepository;

	private User admin;

	@BeforeEach
	void setUp() {
		auditLogRepository.deleteAll();
		admin = userRepository.findByEmailIgnoreCase("admin-stage21@codearena.test")
				.orElseGet(() -> {
					User u = new User();
					u.setEmail("admin-stage21@codearena.test");
					u.setUsername("adminstage21");
					u.setFullName("Stage 21 Admin");
					u.setPasswordHash("hashed");
					u.setRole(UserRole.ADMIN);
					u.setActive(true);
					return userRepository.save(u);
				});
	}

	@Test
	void importsStage20AndStage21CleanlySupportsDryRunIdempotencyConflictProtectionAndCombinedFilters() {
		long v3Seeded = problemRepository.count();

		// 1. Import existing Stage 20 bank first (150 problems)
		ProblemBankImportReport s20 = stage20ImportService.importStage20Bank(admin.getEmail());
		assertThat(s20.totalInBank()).isEqualTo(150);
		assertThat(s20.createdCount()).isEqualTo(150);

		// 2. Dry-run Stage 21 — MUST NOT write any DB rows or audit log
		Stage21ImportReport dryRun = stage21ImportService.importStage21Bank(admin.getEmail(), true);
		assertThat(dryRun.dryRun()).isTrue();
		assertThat(dryRun.totalInBank()).isEqualTo(162);
		assertThat(dryRun.createdCount()).isEqualTo(162);
		assertThat(dryRun.failedCount()).isEqualTo(0);
		assertThat(dryRun.duplicateSkippedCount()).isEqualTo(0);
		assertThat(dryRun.items()).allSatisfy(item -> assertThat(item.outcome()).isEqualTo(Outcome.WOULD_CREATE));
		assertThat(problemRepository.count()).isEqualTo(v3Seeded + 150);
		assertThat(problemMetadataRepository.count()).isEqualTo(0);
		assertThat(auditLogRepository.findAll()).hasSize(1); // Only Stage 20 recorded

		// 3. Real Stage 21 import
		Stage21ImportReport first = stage21ImportService.importStage21Bank(admin.getEmail(), false);
		assertThat(first.dryRun()).isFalse();
		assertThat(first.databaseProduct()).isEqualTo("H2");
		assertThat(first.totalInBank()).isEqualTo(162);
		assertThat(first.createdCount()).isEqualTo(162);
		assertThat(first.createdMetadataCount()).isEqualTo(162);
		assertThat(first.duplicateSkippedCount()).isEqualTo(0);
		assertThat(first.conflictSkippedCount()).isEqualTo(0);
		assertThat(first.failedCount()).isEqualTo(0);
		assertThat(problemRepository.count()).isEqualTo(v3Seeded + 312);
		assertThat(problemMetadataRepository.count()).isEqualTo(162);

		// Verify subject minimums across ALL 11 subjects (V3 + Stage 20 + Stage 21)
		assertThat(problemService.getPublishedProblemsBySubject("c", null)).hasSizeGreaterThanOrEqualTo(35);
		assertThat(problemService.getPublishedProblemsBySubject("cpp", null)).hasSizeGreaterThanOrEqualTo(35);
		assertThat(problemService.getPublishedProblemsBySubject("java", null)).hasSizeGreaterThanOrEqualTo(35);
		assertThat(problemService.getPublishedProblemsBySubject("python", null)).hasSizeGreaterThanOrEqualTo(30);
		assertThat(problemService.getPublishedProblemsBySubject("dsa", null)).hasSizeGreaterThanOrEqualTo(65);
		assertThat(problemService.getPublishedProblemsBySubject("javascript", null)).hasSizeGreaterThanOrEqualTo(25);
		assertThat(problemService.getPublishedProblemsBySubject("dbms", null)).hasSizeGreaterThanOrEqualTo(25);
		assertThat(problemService.getPublishedProblemsBySubject("html", null)).hasSizeGreaterThanOrEqualTo(15);
		assertThat(problemService.getPublishedProblemsBySubject("css", null)).hasSizeGreaterThanOrEqualTo(15);
		assertThat(problemService.getPublishedProblemsBySubject("os", null)).hasSizeGreaterThanOrEqualTo(10);
		assertThat(problemService.getPublishedProblemsBySubject("computer-networks", null)).hasSizeGreaterThanOrEqualTo(10);

		// Verify unique slugs & stable keys
		Set<String> slugs = new HashSet<>();
		Set<String> keys = new HashSet<>();
		for (var item : first.items()) {
			assertThat(slugs.add(item.slug())).as("Duplicate slug %s", item.slug()).isTrue();
			assertThat(keys.add(item.stableKey())).as("Duplicate stableKey %s", item.stableKey()).isTrue();
		}

		// 4. Second run — strict idempotency
		Stage21ImportReport second = stage21ImportService.importStage21Bank(admin.getEmail(), false);
		assertThat(second.createdCount()).isEqualTo(0);
		assertThat(second.createdTestCasesCount()).isEqualTo(0);
		assertThat(second.createdMetadataCount()).isEqualTo(0);
		assertThat(second.alreadyIdenticalCount()).isEqualTo(162);
		assertThat(second.conflictSkippedCount()).isEqualTo(0);
		assertThat(second.failedCount()).isEqualTo(0);

		// 5. Conflict preservation when admin edits a problem or hidden test case
		Problem edited = problemRepository.findBySlugIgnoreCase("c-armstrong-range-finder").orElseThrow();
		edited.setTitle("Admin Edited Armstrong");
		edited.setXpReward(40);
		problemRepository.save(edited);

		Problem tcEdited = problemRepository.findBySlugIgnoreCase("dsa-trapping-rain-water").orElseThrow();
		TestCase hidden = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(tcEdited.getId())
				.stream().filter(t -> !Boolean.TRUE.equals(t.getSample())).findFirst().orElseThrow();
		hidden.setExpectedOutput("123456789");
		testCaseRepository.save(hidden);

		Stage21ImportReport third = stage21ImportService.importStage21Bank(admin.getEmail(), false);
		assertThat(third.alreadyIdenticalCount()).isEqualTo(160);
		assertThat(third.conflictSkippedCount()).isEqualTo(2);
		assertThat(problemRepository.findBySlugIgnoreCase("c-armstrong-range-finder").orElseThrow().getTitle())
				.isEqualTo("Admin Edited Armstrong");

		// 6. Combined BEU / GATE / Interview / Fundamentals / Pattern / Semester / SubjectCode filters
		List<ProblemResponse> cBeuSem1 = problemService.getPublishedProblemsBySubject(
				"c", null, null, "BEU", null, 1, "100203");
		assertThat(cBeuSem1).isNotEmpty();
		assertThat(cBeuSem1).allSatisfy(p -> {
			assertThat(p.beuSemester()).isEqualTo(1);
			assertThat(p.beuSubjectCode()).isEqualTo("100203");
			assertThat(p.prepCategories()).contains("BEU");
		});

		List<ProblemResponse> dsaGraphs = problemService.getPublishedProblemsBySubject(
				"dsa", null, null, "GATE", "Graphs", null, null);
		assertThat(dsaGraphs).isNotEmpty();
		assertThat(dsaGraphs).allSatisfy(p -> {
			assertThat(p.prepCategories()).contains("GATE");
			assertThat(p.interviewPatterns()).contains("Graphs");
		});

		List<ProblemResponse> dsaHardDp = problemService.getPublishedProblemsBySubject(
				"dsa", "HARD", null, "INTERVIEW", "Dynamic Programming", null, null);
		assertThat(dsaHardDp).isNotEmpty();
		assertThat(dsaHardDp).allSatisfy(p -> assertThat(p.difficulty()).isEqualTo(Difficulty.HARD));

		// 7. Detail endpoint returns metadata & sample explanations while NEVER exposing hidden tests
		ProblemDetailResponse detail = problemService.getPublishedProblemBySlug("dsa-kmp-pattern-search");
		assertThat(detail.difficulty()).isEqualTo(Difficulty.HARD);
		assertThat(detail.sampleTestCases()).hasSize(2);
		assertThat(detail.sampleExplanations()).hasSize(2);
		assertThat(detail.timeComplexity()).isEqualTo("O(|T| + |P|)");
		assertThat(detail.spaceComplexity()).isEqualTo("O(|P|)");
		assertThat(detail.approachSummary()).isNotBlank();
		assertThat(detail.explanation()).isNotBlank();
		assertThat(detail.acceptedLanguages()).containsExactlyInAnyOrder("python", "java", "cpp", "c", "javascript");
		assertThat(detail.gateClassification()).isEqualTo("CONCEPT_PRACTICE");
		// Confirm hidden tests exist in DB (>=5) and are NOT leaked to student API
		assertThat(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(detail.id()).size()).isGreaterThanOrEqualTo(7);

		// HTML practical check
		ProblemDetailResponse htmlDetail = problemService.getPublishedProblemBySlug("html-accessible-tabs-tablist");
		assertThat(htmlDetail.challengeType()).isEqualTo("PRACTICAL_FRONTEND");
		assertThat(htmlDetail.inputFormat()).containsIgnoringCase("not stdin/stdout");

		// Ensure no duplicate subjects were created (still exactly 11 seeded subjects)
		assertThat(subjectRepository.count()).isEqualTo(11);
	}

	@Test
	void refusesRemoteTiDbAndProductionTargets() {
		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:mysql://gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/codearena",
				"MySQL",
				"8.0.11-TiDB-v8.5.3",
				"codearena",
				new String[]{}
		)).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("TiDB");

		assertThatThrownBy(() -> SqlContentPackImportService.verifyLocalDatabaseTarget(
				"jdbc:h2:mem:local",
				"H2",
				"2.3",
				"local",
				new String[]{"prod"}
		)).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("prod");
	}
}
