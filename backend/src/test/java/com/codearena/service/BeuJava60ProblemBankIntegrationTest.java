package com.codearena.service;

import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.Stage21ImportReport;
import com.codearena.dto.Stage21ImportReport.Outcome;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.ProblemMetadataRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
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
		BeuJava60ProblemBankImportService.class,
		ProblemService.class,
		ProblemEditorMetadataService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_beu_java60_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class BeuJava60ProblemBankIntegrationTest {

	@Autowired
	private Stage20ProblemBankImportService stage20ImportService;

	@Autowired
	private Stage21ProblemBankImportService stage21ImportService;

	@Autowired
	private BeuJava60ProblemBankImportService beuJava60ImportService;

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
		admin = userRepository.findByEmailIgnoreCase("admin-beu60@codearena.test")
				.orElseGet(() -> {
					User u = new User();
					u.setEmail("admin-beu60@codearena.test");
					u.setUsername("adminbeu60");
					u.setFullName("BEU 60 Admin");
					u.setPasswordHash("hashed");
					u.setRole(UserRole.ADMIN);
					u.setActive(true);
					return userRepository.save(u);
				});
	}

	@Test
	void importsExactly60NewJavaProblemsPreservesExistingSupportsUnitFilterAndIdempotency() {
		long v3Total = problemRepository.count();
		stage20ImportService.importStage20Bank(admin.getEmail());
		stage21ImportService.importStage21Bank(admin.getEmail(), false);

		int existingJavaCount = problemService.getPublishedProblemsBySubject("java", null).size();
		assertThat(existingJavaCount).isEqualTo(40); // 5 V3 + 15 Stage20 + 20 Stage21
		long beforeTotal = problemRepository.count();
		assertThat(beforeTotal).isEqualTo(v3Total + 312);

		// Snapshot titles of existing Java problems
		Map<String, String> existingTitles = new java.util.HashMap<>();
		for (ProblemResponse p : problemService.getPublishedProblemsBySubject("java", null)) {
			existingTitles.put(p.slug(), p.title());
		}

		// 1. Dry-run MUST write zero rows
		Stage21ImportReport dry = beuJava60ImportService.importBeuJava60Bank(admin.getEmail(), true);
		assertThat(dry.dryRun()).isTrue();
		assertThat(dry.totalInBank()).isEqualTo(60);
		assertThat(dry.createdCount()).isEqualTo(60);
		assertThat(dry.duplicateSkippedCount()).isEqualTo(0);
		assertThat(dry.conflictSkippedCount()).isEqualTo(0);
		assertThat(dry.failedCount()).isEqualTo(0);
		assertThat(problemRepository.count()).isEqualTo(beforeTotal);

		// 2. Real import
		Stage21ImportReport first = beuJava60ImportService.importBeuJava60Bank(admin.getEmail(), false);
		assertThat(first.totalInBank()).isEqualTo(60);
		assertThat(first.createdCount()).isEqualTo(60);
		assertThat(first.createdMetadataCount()).isEqualTo(60);
		assertThat(first.duplicateSkippedCount()).isEqualTo(0);
		assertThat(first.conflictSkippedCount()).isEqualTo(0);
		assertThat(first.failedCount()).isEqualTo(0);
		assertThat(problemRepository.count()).isEqualTo(beforeTotal + 60);

		// Verify combined Java count = 100 (40 existing + 60 new) and zero other subjects touched
		List<ProblemResponse> allJava = problemService.getPublishedProblemsBySubject("java", null);
		assertThat(allJava).hasSize(100);
		assertThat(subjectRepository.count()).isEqualTo(11);
		for (var entry : existingTitles.entrySet()) {
			Problem preserved = problemRepository.findBySlugIgnoreCase(entry.getKey()).orElseThrow();
			assertThat(preserved.getTitle()).isEqualTo(entry.getValue());
		}

		// Verify unit-wise counts (10 each) and difficulty distribution (3E, 5M, 2H per unit)
		Set<String> newSlugs = new HashSet<>();
		for (int unit = 1; unit <= 6; unit++) {
			final int u = unit;
			List<ProblemResponse> unitList = problemService.getPublishedProblemsBySubject(
					"java", null, null, "BEU", null, 3, "105303", u);
			// Filter strictly to the new BEU-60 pack by checking slug prefix
			List<ProblemResponse> beu60Unit = unitList.stream()
					.filter(p -> p.slug().startsWith("java-u" + u + "-"))
					.toList();
			assertThat(beu60Unit).as("Unit %d count", unit).hasSize(10);
			Map<Difficulty, Integer> diffCounts = new EnumMap<>(Difficulty.class);
			for (ProblemResponse p : beu60Unit) {
				assertThat(newSlugs.add(p.slug())).isTrue();
				assertThat(p.beuSemester()).isEqualTo(3);
				assertThat(p.beuSubjectCode()).isEqualTo("105303");
				diffCounts.merge(p.difficulty(), 1, Integer::sum);
			}
			assertThat(diffCounts.get(Difficulty.EASY)).isEqualTo(3);
			assertThat(diffCounts.get(Difficulty.MEDIUM)).isEqualTo(5);
			assertThat(diffCounts.get(Difficulty.HARD)).isEqualTo(2);
		}
		assertThat(newSlugs).hasSize(60);

		// Invalid unit throws clear IllegalArgumentException
		assertThatThrownBy(() -> problemService.getPublishedProblemsBySubject(
				"java", null, null, "BEU", null, 3, "105303", 7))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("1 to 6");

		// Detail endpoint exposes sample tests & concise starter template, never hidden tests or ref solution
		ProblemDetailResponse detail = problemService.getPublishedProblemBySlug("java-u5-wait-notify-bounded-buffer");
		assertThat(detail.sampleTestCases()).hasSize(2);
		assertThat(detail.starterTemplates().get("java")).contains("public class Main");
		assertThat(detail.starterTemplates().get("java").trim().lines().count()).isLessThanOrEqualTo(10);
		assertThat(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(detail.id()).size()).isGreaterThanOrEqualTo(8);

		// 3. Second import is strictly idempotent
		Stage21ImportReport second = beuJava60ImportService.importBeuJava60Bank(admin.getEmail(), false);
		assertThat(second.createdCount()).isEqualTo(0);
		assertThat(second.alreadyIdenticalCount()).isEqualTo(60);
		assertThat(second.conflictSkippedCount()).isEqualTo(0);
		assertThat(second.failedCount()).isEqualTo(0);

		// 4. Conflict protection leaves admin edits untouched
		Problem edited = problemRepository.findBySlugIgnoreCase("java-u1-electricity-bill-slabs").orElseThrow();
		edited.setTitle("Admin Custom Title");
		problemRepository.save(edited);

		Stage21ImportReport third = beuJava60ImportService.importBeuJava60Bank(admin.getEmail(), false);
		assertThat(third.alreadyIdenticalCount()).isEqualTo(59);
		assertThat(third.conflictSkippedCount()).isEqualTo(1);
		assertThat(third.items().stream().filter(i -> i.outcome() == Outcome.CONFLICT_SKIPPED))
				.hasSize(1);
		assertThat(problemRepository.findBySlugIgnoreCase("java-u1-electricity-bill-slabs").orElseThrow().getTitle())
				.isEqualTo("Admin Custom Title");

		assertThat(problemMetadataRepository.count()).isEqualTo(162 + 60);
	}
}
