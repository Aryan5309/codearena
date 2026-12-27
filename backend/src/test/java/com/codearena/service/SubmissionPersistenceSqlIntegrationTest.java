package com.codearena.service;

import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserProblemSolve;
import com.codearena.entity.UserRole;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.SubmissionPersistenceService.PersistedSubmissionOutcome;
import com.codearena.service.execution.ExecutionLanguage;
import com.codearena.service.execution.ExecutionResult;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Isolated H2 (MySQL compatibility mode) SQL integration tests verifying submission persistence,
 * first-solve XP atomicity, duplicate solve idempotency, and database unique constraints
 * without touching TiDB Cloud.
 *
 * <p>Uses {@link Propagation#NOT_SUPPORTED} at class level so {@link SubmissionPersistenceService}'s
 * own Spring {@code @Transactional} boundaries commit and lock against H2 SQL genuinely.
 *
 * <p>Note: H2 validates SQL persistence, foreign keys, unique constraints, and Spring transaction
 * boundaries, whereas real InnoDB/TiDB distributed row locking ({@code SELECT ... FOR UPDATE})
 * semantics require a live MySQL/TiDB engine to benchmark contention.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(SubmissionPersistenceService.class)
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_sql_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
})
class SubmissionPersistenceSqlIntegrationTest {

	@Autowired
	private SubmissionPersistenceService persistenceService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private ProblemRepository problemRepository;

	@Autowired
	private SubmissionRepository submissionRepository;

	@Autowired
	private UserProblemSolveRepository solveRepository;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;

	@Autowired
	private TransactionTemplate transactionTemplate;

	private User student;
	private User otherStudent;
	private Problem easyProblem;
	private Problem mediumProblem;

	@BeforeEach
	void seedIsolatedData() {
		transactionTemplate.executeWithoutResult(status -> {
			solveRepository.deleteAllInBatch();
			submissionRepository.deleteAllInBatch();
			entityManager.createNativeQuery("DELETE FROM mcq_attempt_answers").executeUpdate();
			entityManager.createNativeQuery("DELETE FROM mcq_attempts").executeUpdate();
			entityManager.createNativeQuery("DELETE FROM user_mcq_solves").executeUpdate();
			entityManager.createNativeQuery("DELETE FROM mcq_questions").executeUpdate();
			problemRepository.deleteAllInBatch();
			entityManager.createNativeQuery("DELETE FROM topics").executeUpdate();
			subjectRepository.deleteAllInBatch();
			userRepository.deleteAllInBatch();

			User s1 = new User();
			s1.setFullName("SQL Test Student");
			s1.setUsername("sql_student_1");
			s1.setEmail("sql1@codearena.local");
			s1.setPasswordHash("$2a$10$dummyhashvalueforisolatedtestonly123456789012345");
			s1.setRole(UserRole.STUDENT);
			s1.setTotalXp(0);
			s1.setActive(true);
			student = userRepository.saveAndFlush(s1);

			User s2 = new User();
			s2.setFullName("SQL Other Student");
			s2.setUsername("sql_student_2");
			s2.setEmail("sql2@codearena.local");
			s2.setPasswordHash("$2a$10$dummyhashvalueforisolatedtestonly123456789012345");
			s2.setRole(UserRole.STUDENT);
			s2.setTotalXp(0);
			s2.setActive(true);
			otherStudent = userRepository.saveAndFlush(s2);

			Subject dsa = new Subject();
			dsa.setSlug("dsa-sql-test");
			dsa.setName("DSA SQL Test");
			dsa.setCategory("Core CS");
			dsa.setDescription("Isolated test subject");
			dsa.setDisplayOrder(1);
			dsa.setActive(true);
			dsa = subjectRepository.saveAndFlush(dsa);

			Problem p1 = new Problem();
			p1.setSubject(dsa);
			p1.setSlug("two-sum-sql");
			p1.setTitle("Two Sum");
			p1.setDifficulty(Difficulty.EASY);
			p1.setStatement("Find two numbers");
			p1.setXpReward(10);
			p1.setPublished(true);
			easyProblem = problemRepository.saveAndFlush(p1);

			Problem p2 = new Problem();
			p2.setSubject(dsa);
			p2.setSlug("binary-search-sql");
			p2.setTitle("Binary Search");
			p2.setDifficulty(Difficulty.MEDIUM);
			p2.setStatement("Find index");
			p2.setXpReward(20);
			p2.setPublished(true);
			mediumProblem = problemRepository.saveAndFlush(p2);
		});
	}

	@Test
	void failedSubmissionsPersistHistoryWithZeroXpAndNoSolveRecord() {
		ExecutionResult wa = new ExecutionResult(
				SubmissionVerdict.WRONG_ANSWER, 18, 1024, null, null, List.of()
		);
		ExecutionResult tle = new ExecutionResult(
				SubmissionVerdict.TIME_LIMIT_EXCEEDED, 2005, 2048, null, null, List.of()
		);

		PersistedSubmissionOutcome waOutcome = persistenceService.recordEvaluatedSubmission(
				student, easyProblem, ExecutionLanguage.PYTHON, "print(1)", wa
		);
		PersistedSubmissionOutcome tleOutcome = persistenceService.recordEvaluatedSubmission(
				student, easyProblem, ExecutionLanguage.JAVA, "class Main {}", tle
		);

		assertThat(waOutcome.xpAwarded()).isZero();
		assertThat(waOutcome.newlySolved()).isFalse();
		assertThat(tleOutcome.xpAwarded()).isZero();
		assertThat(tleOutcome.newlySolved()).isFalse();

		User refreshed = userRepository.findById(student.getId()).orElseThrow();
		assertThat(refreshed.getTotalXp()).isZero();
		assertThat(solveRepository.countByUserId(student.getId())).isZero();
		assertThat(submissionRepository.countByUserId(student.getId())).isEqualTo(2L);
	}

	@Test
	void firstAcceptedSolveAwardsXpOnceAndDuplicateAcceptedAwardsZeroAdditionalXp() {
		ExecutionResult accepted = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 22, 4096, null, null, List.of()
		);

		PersistedSubmissionOutcome first = persistenceService.recordEvaluatedSubmission(
				student, easyProblem, ExecutionLanguage.JAVA, "class Main { /* 1 */ }", accepted
		);

		assertThat(first.newlySolved()).isTrue();
		assertThat(first.xpAwarded()).isEqualTo(10);
		assertThat(userRepository.findById(student.getId()).orElseThrow().getTotalXp()).isEqualTo(10);

		PersistedSubmissionOutcome duplicate = persistenceService.recordEvaluatedSubmission(
				student, easyProblem, ExecutionLanguage.PYTHON, "print('ok')", accepted
		);

		assertThat(duplicate.newlySolved()).isFalse();
		assertThat(duplicate.xpAwarded()).isZero();
		assertThat(userRepository.findById(student.getId()).orElseThrow().getTotalXp()).isEqualTo(10);
		assertThat(solveRepository.countByUserId(student.getId())).isEqualTo(1L);
		assertThat(submissionRepository.countByUserId(student.getId())).isEqualTo(2L);

		PersistedSubmissionOutcome secondProblem = persistenceService.recordEvaluatedSubmission(
				student, mediumProblem, ExecutionLanguage.CPP, "int main(){}", accepted
		);

		assertThat(secondProblem.newlySolved()).isTrue();
		assertThat(secondProblem.xpAwarded()).isEqualTo(20);
		assertThat(userRepository.findById(student.getId()).orElseThrow().getTotalXp()).isEqualTo(30);
		assertThat(userRepository.findById(otherStudent.getId()).orElseThrow().getTotalXp()).isZero();

		var historyPage = submissionRepository.findSubmissionHistoryByUserId(
				student.getId(), PageRequest.of(0, 10)
		);
		var solvedPage = solveRepository.findSolvedProblemsByUserId(
				student.getId(), PageRequest.of(0, 10)
		);
		assertThat(historyPage.getTotalElements()).isEqualTo(3L);
		assertThat(solvedPage.getTotalElements()).isEqualTo(2L);
	}

	@Test
	void entityUniqueConstraintBlocksDuplicateUserProblemSolveRowsAtSqlLevel() {
		ExecutionResult accepted = new ExecutionResult(
				SubmissionVerdict.ACCEPTED, 10, 512, null, null, List.of()
		);
		PersistedSubmissionOutcome first = persistenceService.recordEvaluatedSubmission(
				student, easyProblem, ExecutionLanguage.C, "int main(){return 0;}", accepted
		);
		assertThat(first.newlySolved()).isTrue();

		Submission savedSecond = transactionTemplate.execute(status -> {
			Submission secondAccepted = new Submission();
			secondAccepted.setUser(student);
			secondAccepted.setProblem(easyProblem);
			secondAccepted.setLanguage("c");
			secondAccepted.setSourceCode("int main(){return 0;}");
			secondAccepted.setVerdict(SubmissionVerdict.ACCEPTED);
			secondAccepted.setXpAwarded(0);
			return submissionRepository.saveAndFlush(secondAccepted);
		});

		assertThatThrownBy(() -> transactionTemplate.executeWithoutResult(status -> {
			UserProblemSolve conflictingSolve = new UserProblemSolve();
			conflictingSolve.setUser(student);
			conflictingSolve.setProblem(easyProblem);
			conflictingSolve.setAcceptedSubmission(savedSecond);
			conflictingSolve.setXpAwarded(10);
			solveRepository.saveAndFlush(conflictingSolve);
		})).isInstanceOf(DataIntegrityViolationException.class);

		assertThat(solveRepository.countByUserId(student.getId())).isEqualTo(1L);
		assertThat(userRepository.findById(student.getId()).orElseThrow().getTotalXp()).isEqualTo(10);
	}
}
