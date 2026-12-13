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
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service layer for read-only problem listing and detail operations.
 */
@Service
public class ProblemService {

	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final TestCaseRepository testCaseRepository;

	public ProblemService(
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository
	) {
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.testCaseRepository = testCaseRepository;
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(String subjectSlug, String difficultyParam) {
		Subject subject = subjectRepository.findBySlugAndActiveTrue(subjectSlug)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectSlug));

		Difficulty difficulty = parseDifficulty(difficultyParam);

		List<Problem> problems = (difficulty == null)
				? problemRepository.findBySubjectSlugAndPublishedTrueOrderByIdAsc(subject.getSlug())
				: problemRepository.findBySubjectSlugAndDifficultyAndPublishedTrueOrderByIdAsc(
						subject.getSlug(),
						difficulty
				);

		return problems.stream()
				.map(problem -> toResponse(problem, subject))
				.toList();
	}

	@Transactional(readOnly = true)
	public ProblemDetailResponse getPublishedProblemBySlug(String slug) {
		Problem problem = problemRepository.findBySlugAndPublishedTrue(slug)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found: " + slug));

		Subject subject = problem.getSubject();
		if (subject == null || !Boolean.TRUE.equals(subject.getActive())) {
			throw new ResourceNotFoundException("Problem not found: " + slug);
		}

		// Strictly fetch visible sample test cases only; never expose hidden test cases.
		List<SampleTestCaseResponse> sampleTestCases = testCaseRepository
				.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(problem.getId())
				.stream()
				.map(this::toSampleTestCaseResponse)
				.toList();

		return toDetailResponse(problem, subject, sampleTestCases);
	}

	private Difficulty parseDifficulty(String difficultyParam) {
		if (difficultyParam == null || difficultyParam.isBlank()) {
			return null;
		}
		String normalized = difficultyParam.trim().toUpperCase(Locale.ROOT);
		try {
			return Difficulty.valueOf(normalized);
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException(
					"Invalid difficulty '" + difficultyParam.trim() + "'. Allowed values: EASY, MEDIUM, HARD."
			);
		}
	}

	private ProblemResponse toResponse(Problem problem, Subject subject) {
		return new ProblemResponse(
				problem.getId(),
				problem.getSlug(),
				problem.getTitle(),
				problem.getDifficulty(),
				problem.getXpReward(),
				subject.getSlug(),
				subject.getName()
		);
	}

	private SampleTestCaseResponse toSampleTestCaseResponse(TestCase testCase) {
		return new SampleTestCaseResponse(
				testCase.getId(),
				testCase.getInputData(),
				testCase.getExpectedOutput(),
				testCase.getOrderIndex()
		);
	}

	private ProblemDetailResponse toDetailResponse(
			Problem problem,
			Subject subject,
			List<SampleTestCaseResponse> sampleTestCases
	) {
		return new ProblemDetailResponse(
				problem.getId(),
				problem.getSlug(),
				problem.getTitle(),
				problem.getDifficulty(),
				problem.getXpReward(),
				subject.getSlug(),
				subject.getName(),
				problem.getStatement(),
				problem.getConstraintsText(),
				problem.getInputFormat(),
				problem.getOutputFormat(),
				problem.getSampleInput(),
				problem.getSampleOutput(),
				sampleTestCases
		);
	}
}
