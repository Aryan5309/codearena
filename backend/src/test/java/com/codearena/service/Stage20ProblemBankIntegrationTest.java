package com.codearena.service;

import com.codearena.dto.ProblemBankImportReport;
import com.codearena.dto.ProblemBankImportReport.Outcome;
import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.TestCase;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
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

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		AdminAuditService.class,
		Stage20ProblemBankImportService.class,
		ProblemService.class,
		ObjectMapper.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage20_bank_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.sql-runner.enabled=false"
})
class Stage20ProblemBankIntegrationTest {

	@Autowired
	private Stage20ProblemBankImportService importService;

	@Autowired
	private ProblemService problemService;

	@Autowired
	private ProblemRepository problemRepository;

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
		admin = userRepository.findByEmailIgnoreCase("admin-stage20@codearena.test")
				.orElseGet(() -> {
					User u = new User();
					u.setEmail("admin-stage20@codearena.test");
					u.setUsername("adminstage20");
					u.setFullName("Stage 20 Admin");
					u.setPasswordHash("hashed");
					u.setRole(UserRole.ADMIN);
					u.setActive(true);
					return userRepository.save(u);
				});
	}

	@Test
	void importsAll150ProblemsIdempotentlyPreservesConflictsAndFiltersByPrep() {
		long seededCountBefore = problemRepository.count();

		// 1. FIRST IMPORT
		ProblemBankImportReport first = importService.importStage20Bank(admin.getEmail());
		assertThat(first.databaseProduct()).isEqualTo("H2");
		assertThat(first.totalInBank()).isEqualTo(150);
		assertThat(first.createdCount()).isEqualTo(150);
		assertThat(first.createdTestCasesCount()).isEqualTo(560);
		assertThat(first.alreadyIdenticalCount()).isEqualTo(0);
		assertThat(first.conflictSkippedCount()).isEqualTo(0);
		assertThat(problemRepository.count()).isEqualTo(seededCountBefore + 150);

		// Verify all 150 imported slugs are unique
		Set<String> slugs = new HashSet<>();
		for (var item : first.items()) {
			assertThat(slugs.add(item.slug())).as("Duplicate slug: %s", item.slug()).isTrue();
		}

		// 2. SECOND IMPORT — STRICT IDEMPOTENCY
		ProblemBankImportReport second = importService.importStage20Bank(admin.getEmail());
		assertThat(second.createdCount()).isEqualTo(0);
		assertThat(second.createdTestCasesCount()).isEqualTo(0);
		assertThat(second.alreadyIdenticalCount()).isEqualTo(150);
		assertThat(second.conflictSkippedCount()).isEqualTo(0);
		assertThat(problemRepository.count()).isEqualTo(seededCountBefore + 150);

		// 3. CONFLICT PRESERVATION
		Problem edited = problemRepository.findBySlugIgnoreCase("c-pointer-swap-and-sum").orElseThrow();
		Long originalId = edited.getId();
		edited.setTitle("Admin Custom Title");
		edited.setXpReward(50);
		problemRepository.save(edited);

		Problem tcEdited = problemRepository.findBySlugIgnoreCase("dsa-two-pointers-container-water").orElseThrow();
		TestCase hidden = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(tcEdited.getId())
				.stream().filter(t -> !Boolean.TRUE.equals(t.getSample())).findFirst().orElseThrow();
		hidden.setExpectedOutput("999999");
		testCaseRepository.save(hidden);

		ProblemBankImportReport third = importService.importStage20Bank(admin.getEmail());
		assertThat(third.createdCount()).isEqualTo(0);
		assertThat(third.alreadyIdenticalCount()).isEqualTo(148);
		assertThat(third.conflictSkippedCount()).isEqualTo(2);
		assertThat(third.items()).anySatisfy(i -> {
			assertThat(i.slug()).isEqualTo("c-pointer-swap-and-sum");
			assertThat(i.outcome()).isEqualTo(Outcome.CONFLICT_SKIPPED);
			assertThat(i.detail()).contains("title").contains("xpReward");
		});
		assertThat(problemRepository.findBySlugIgnoreCase("c-pointer-swap-and-sum").orElseThrow().getTitle())
				.isEqualTo("Admin Custom Title");
		assertThat(problemRepository.findBySlugIgnoreCase("c-pointer-swap-and-sum").orElseThrow().getId())
				.isEqualTo(originalId);

		// 4. SUBJECT & PREP FILTERING + HIDDEN TEST CASE SECURITY
		List<ProblemResponse> dsaAll = problemService.getPublishedProblemsBySubject("dsa", null, null, null);
		assertThat(dsaAll.size()).isGreaterThanOrEqualTo(18);
		List<ProblemResponse> dsaGate = problemService.getPublishedProblemsBySubject("dsa", null, null, "GATE");
		assertThat(dsaGate).isNotEmpty();
		List<ProblemResponse> dsaBeu = problemService.getPublishedProblemsBySubject("dsa", null, null, "BEU");
		assertThat(dsaBeu).isNotEmpty();
		List<ProblemResponse> dsaInterview = problemService.getPublishedProblemsBySubject("dsa", null, null, "INTERVIEW");
		assertThat(dsaInterview).isNotEmpty();

		ProblemDetailResponse detail = problemService.getPublishedProblemBySlug("dsa-dp-01-knapsack");
		assertThat(detail.difficulty()).isEqualTo(Difficulty.HARD);
		assertThat(detail.sampleTestCases()).hasSize(2);
		assertThat(detail.statement()).contains("BEU Semester Practice").contains("GATE Concept Practice");
		assertThat(detail.explanation()).isNotBlank();
		// Confirm hidden test cases are never serialized to student detail
		assertThat(testCaseRepository.findByProblemIdOrderByOrderIndexAsc(detail.id())).hasSize(4);

		// Practical HTML/CSS frontend challenge is clearly marked non-stdin/stdout
		ProblemDetailResponse htmlDetail = problemService.getPublishedProblemBySlug("html-semantic-page-landmarks");
		assertThat(htmlDetail.statement()).contains("Practical Frontend Challenge");
		assertThat(htmlDetail.sampleTestCases()).hasSize(1);

		// Audit log recorded for all 3 runs
		assertThat(auditLogRepository.findAll()).hasSize(3);
	}
}
