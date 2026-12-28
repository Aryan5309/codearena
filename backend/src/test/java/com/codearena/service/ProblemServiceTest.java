package com.codearena.service;

import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.SampleTestCaseResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProblemServiceTest {

	@Mock
	private SubjectRepository subjectRepository;

	@Mock
	private ProblemRepository problemRepository;

	@Mock
	private TestCaseRepository testCaseRepository;

	@InjectMocks
	private ProblemService problemService;

	@Test
	void getPublishedProblemsReturnsAllPublishedWhenDifficultyOmitted() {
		Subject javaSubject = buildSubject(2L, "java", "Java", true);
		Problem bankAccount = buildProblem(104L, javaSubject, "bank-account-class", "Implement BankAccount Class",
				Difficulty.EASY, 10, true);

		when(subjectRepository.findBySlugAndActiveTrue("java")).thenReturn(Optional.of(javaSubject));
		when(problemRepository.findBySubjectSlugAndPublishedTrueOrderByIdAsc("java"))
				.thenReturn(List.of(bankAccount));

		List<ProblemResponse> result = problemService.getPublishedProblemsBySubject("java", null);

		verify(problemRepository).findBySubjectSlugAndPublishedTrueOrderByIdAsc("java");
		assertThat(result).containsExactly(
				new ProblemResponse(104L, "bank-account-class", "Implement BankAccount Class", Difficulty.EASY, 10,
						"java", "Java"));
	}

	@Test
	void getPublishedProblemsFiltersCaseInsensitivelyByDifficulty() {
		Subject dsaSubject = buildSubject(1L, "dsa", "Data Structures & Algorithms", true);
		Problem linkedList = buildProblem(201L, dsaSubject, "reverse-linked-list", "Reverse Linked List",
				Difficulty.MEDIUM, 20, true);

		when(subjectRepository.findBySlugAndActiveTrue("dsa")).thenReturn(Optional.of(dsaSubject));
		when(problemRepository.findBySubjectSlugAndDifficultyAndPublishedTrueOrderByIdAsc("dsa", Difficulty.MEDIUM))
				.thenReturn(List.of(linkedList));

		List<ProblemResponse> result = problemService.getPublishedProblemsBySubject("dsa", "  medium ");

		verify(problemRepository).findBySubjectSlugAndDifficultyAndPublishedTrueOrderByIdAsc("dsa", Difficulty.MEDIUM);
		assertThat(result).hasSize(1);
		assertThat(result.get(0).difficulty()).isEqualTo(Difficulty.MEDIUM);
	}

	@Test
	void getPublishedProblemsThrowsNotFoundWhenSubjectMissingOrInactive() {
		when(subjectRepository.findBySlugAndActiveTrue("unknown")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> problemService.getPublishedProblemsBySubject("unknown", null))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessageContaining("unknown");

		verifyNoInteractions(problemRepository);
	}

	@Test
	void getPublishedProblemsThrowsBadRequestWhenDifficultyInvalid() {
		Subject javaSubject = buildSubject(2L, "java", "Java", true);
		when(subjectRepository.findBySlugAndActiveTrue("java")).thenReturn(Optional.of(javaSubject));

		assertThatThrownBy(() -> problemService.getPublishedProblemsBySubject("java", "expert"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("EASY, MEDIUM, HARD");

		verifyNoInteractions(problemRepository);
	}

	@Test
	void getPublishedProblemBySlugReturnsFullDetailsAndOnlySampleTestCases() {
		Subject dsaSubject = buildSubject(1L, "dsa", "Data Structures & Algorithms", true);
		Problem twoSum = buildProblem(1L, dsaSubject, "two-sum", "Two Sum", Difficulty.EASY, 10, true);
		twoSum.setStatement("Find two indices adding up to target.");
		twoSum.setConstraintsText("2 <= n <= 10^4");
		twoSum.setInputFormat("Line 1: n target");
		twoSum.setOutputFormat("i j");
		twoSum.setSampleInput("4 9\n2 7 11 15");
		twoSum.setSampleOutput("0 1");

		TestCase sampleCase = buildTestCase(11L, twoSum, "4 9\n2 7 11 15", "0 1", true, 1);

		when(problemRepository.findBySlugAndPublishedTrue("two-sum")).thenReturn(Optional.of(twoSum));
		when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(1L))
				.thenReturn(List.of(sampleCase));

		ProblemDetailResponse detail = problemService.getPublishedProblemBySlug("two-sum");

		verify(testCaseRepository).findByProblemIdAndSampleTrueOrderByOrderIndexAsc(1L);
		verify(testCaseRepository, never()).findByProblemIdOrderByOrderIndexAsc(1L);

		assertThat(detail).isEqualTo(new ProblemDetailResponse(
				1L,
				"two-sum",
				"Two Sum",
				Difficulty.EASY,
				10,
				"dsa",
				"Data Structures & Algorithms",
				"Find two indices adding up to target.",
				"2 <= n <= 10^4",
				"Line 1: n target",
				"i j",
				"4 9\n2 7 11 15",
				"0 1",
				List.of(new SampleTestCaseResponse(11L, "4 9\n2 7 11 15", "0 1", 1))));
	}

	@Test
	void getPublishedProblemBySlugThrowsNotFoundWhenMissingOrUnpublished() {
		when(problemRepository.findBySlugAndPublishedTrue("draft-problem")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> problemService.getPublishedProblemBySlug("draft-problem"))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessageContaining("draft-problem");

		verifyNoInteractions(testCaseRepository);
	}

	@Test
	void getPublishedProblemBySlugThrowsNotFoundWhenSubjectInactive() {
		Subject inactiveSubject = buildSubject(9L, "legacy", "Legacy", false);
		Problem orphanProblem = buildProblem(55L, inactiveSubject, "legacy-task", "Legacy Task", Difficulty.EASY, 10,
				true);

		when(problemRepository.findBySlugAndPublishedTrue("legacy-task")).thenReturn(Optional.of(orphanProblem));

		assertThatThrownBy(() -> problemService.getPublishedProblemBySlug("legacy-task"))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessageContaining("legacy-task");

		verifyNoInteractions(testCaseRepository);
	}

	@Test
	void getPublishedProblemBySlugThrowsNotFoundWhenSubjectUnpublishedOrComingSoon() {
		Subject unpublishedSubject = buildSubject(10L, "draft-sub", "Draft Subject", true);
		unpublishedSubject.setPublished(false);
		Problem underUnpublished = buildProblem(60L, unpublishedSubject, "draft-sub-prob", "Draft Sub Prob",
				Difficulty.EASY, 10, true);
		when(problemRepository.findBySlugAndPublishedTrue("draft-sub-prob")).thenReturn(Optional.of(underUnpublished));

		assertThatThrownBy(() -> problemService.getPublishedProblemBySlug("draft-sub-prob"))
				.isInstanceOf(ResourceNotFoundException.class);

		Subject comingSoonSubject = buildSubject(11L, "soon-sub", "Soon Subject", true);
		comingSoonSubject.setComingSoon(true);
		Problem underComingSoon = buildProblem(61L, comingSoonSubject, "soon-sub-prob", "Soon Sub Prob",
				Difficulty.EASY, 10, true);
		when(problemRepository.findBySlugAndPublishedTrue("soon-sub-prob")).thenReturn(Optional.of(underComingSoon));

		assertThatThrownBy(() -> problemService.getPublishedProblemBySlug("soon-sub-prob"))
				.isInstanceOf(ResourceNotFoundException.class);

		verifyNoInteractions(testCaseRepository);
	}

	private Subject buildSubject(Long id, String slug, String name, boolean active) {
		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", id);
		subject.setSlug(slug);
		subject.setName(name);
		subject.setCategory("Core CS");
		subject.setActive(active);
		return subject;
	}

	private Problem buildProblem(
			Long id,
			Subject subject,
			String slug,
			String title,
			Difficulty difficulty,
			Integer xpReward,
			boolean published) {
		Problem problem = new Problem();
		ReflectionTestUtils.setField(problem, "id", id);
		problem.setSubject(subject);
		problem.setSlug(slug);
		problem.setTitle(title);
		problem.setDifficulty(difficulty);
		problem.setStatement("Statement");
		problem.setXpReward(xpReward);
		problem.setPublished(published);
		return problem;
	}

	private TestCase buildTestCase(
			Long id,
			Problem problem,
			String inputData,
			String expectedOutput,
			boolean sample,
			Integer orderIndex) {
		TestCase tc = new TestCase();
		ReflectionTestUtils.setField(tc, "id", id);
		tc.setProblem(problem);
		tc.setInputData(inputData);
		tc.setExpectedOutput(expectedOutput);
		tc.setSample(sample);
		tc.setOrderIndex(orderIndex);
		return tc;
	}
}
