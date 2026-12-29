package com.codearena.service;

import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.SampleTestCaseResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.ProblemMetadata;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemHintRepository;
import com.codearena.repository.ProblemMetadataRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service layer for read-only problem listing, multi-facet filtering, and detail operations.
 */
@Service
public class ProblemService {

	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final TestCaseRepository testCaseRepository;
	private final ProblemMetadataRepository problemMetadataRepository;
	private final ObjectMapper objectMapper;
	private ProblemEditorMetadataService editorMetadataService;
	private ProblemHintRepository problemHintRepository;

	public ProblemService(
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository
	) {
		this(subjectRepository, problemRepository, testCaseRepository, null, null);
	}

	@Autowired
	public ProblemService(
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			ProblemMetadataRepository problemMetadataRepository
	) {
		this(subjectRepository, problemRepository, testCaseRepository, problemMetadataRepository, new ObjectMapper());
	}

	public ProblemService(
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			TestCaseRepository testCaseRepository,
			ProblemMetadataRepository problemMetadataRepository,
			ObjectMapper objectMapper
	) {
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.testCaseRepository = testCaseRepository;
		this.problemMetadataRepository = problemMetadataRepository;
		this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
	}

	@Autowired(required = false)
	public void setEditorMetadataService(ProblemEditorMetadataService editorMetadataService) {
		this.editorMetadataService = editorMetadataService;
	}

	@Autowired(required = false)
	public void setProblemHintRepository(ProblemHintRepository problemHintRepository) {
		this.problemHintRepository = problemHintRepository;
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(String subjectSlug, String difficultyParam) {
		return getPublishedProblemsBySubject(subjectSlug, difficultyParam, null, null, null, null, null);
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(
			String subjectSlug,
			String difficultyParam,
			String topicSlugParam
	) {
		return getPublishedProblemsBySubject(subjectSlug, difficultyParam, topicSlugParam, null, null, null, null);
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(
			String subjectSlug,
			String difficultyParam,
			String topicSlugParam,
			String prepParam
	) {
		return getPublishedProblemsBySubject(subjectSlug, difficultyParam, topicSlugParam, prepParam, null, null, null);
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(
			String subjectSlug,
			String difficultyParam,
			String topicSlugParam,
			String prepParam,
			String patternParam,
			Integer semesterParam,
			String subjectCodeParam
	) {
		return getPublishedProblemsBySubject(
				subjectSlug, difficultyParam, topicSlugParam, prepParam, patternParam, semesterParam, subjectCodeParam, null
		);
	}

	@Transactional(readOnly = true)
	public List<ProblemResponse> getPublishedProblemsBySubject(
			String subjectSlug,
			String difficultyParam,
			String topicSlugParam,
			String prepParam,
			String patternParam,
			Integer semesterParam,
			String subjectCodeParam,
			Integer unitParam
	) {
		Subject subject = subjectRepository.findBySlugAndActiveTrue(subjectSlug)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectSlug));

		if (!Boolean.TRUE.equals(subject.getActive()) || !Boolean.TRUE.equals(subject.getPublished())) {
			throw new ResourceNotFoundException("Subject not found: " + subjectSlug);
		}
		Difficulty difficulty = parseDifficulty(difficultyParam);
		String normalizedTopicSlug = normalizeOptional(topicSlugParam);
		String normalizedPrep = normalizePrep(prepParam);
		String prepMarker = resolvePrepMarker(normalizedPrep);
		String normalizedPattern = normalizeOptional(patternParam);
		String normalizedSubjectCode = normalizeOptional(subjectCodeParam);
		Integer validatedUnit = validateUnit(unitParam);

		if (Boolean.TRUE.equals(subject.getComingSoon())) {
			return List.of();
		}

		List<Problem> problems = (difficulty == null)
				? problemRepository.findBySubjectSlugAndPublishedTrueOrderByIdAsc(subject.getSlug())
				: problemRepository.findBySubjectSlugAndDifficultyAndPublishedTrueOrderByIdAsc(
						subject.getSlug(),
						difficulty
				);

		List<Problem> visible = problems.stream()
				.filter(this::isTopicVisibleToStudents)
				.toList();

		Map<Long, ProblemMetadata> metadataMap = loadMetadataMap(visible);

		return visible.stream()
				.filter(p -> normalizedTopicSlug == null
						|| (p.getTopic() != null && p.getTopic().getSlug().equalsIgnoreCase(normalizedTopicSlug)))
				.filter(p -> matchesPrep(p, metadataMap.get(p.getId()), normalizedPrep, prepMarker))
				.filter(p -> matchesPattern(metadataMap.get(p.getId()), normalizedPattern))
				.filter(p -> matchesBeuSemester(metadataMap.get(p.getId()), semesterParam))
				.filter(p -> matchesBeuSubjectCode(metadataMap.get(p.getId()), normalizedSubjectCode))
				.filter(p -> matchesUnit(metadataMap.get(p.getId()), validatedUnit))
				.sorted(Comparator.comparingInt(p -> p.getDisplayOrder() != null ? p.getDisplayOrder() : 0))
				.map(problem -> toResponse(problem, subject, metadataMap.get(problem.getId())))
				.toList();
	}

	@Transactional(readOnly = true)
	public ProblemDetailResponse getPublishedProblemBySlug(String slug) {
		Problem problem = problemRepository.findBySlugAndPublishedTrue(slug)
				.orElseThrow(() -> new ResourceNotFoundException("Problem not found: " + slug));

		Subject subject = problem.getSubject();
		if (subject == null || !subject.isAvailableToStudents() || !isTopicVisibleToStudents(problem)) {
			throw new ResourceNotFoundException("Problem not found: " + slug);
		}

		// Strictly fetch visible sample test cases only; never expose hidden test cases.
		List<SampleTestCaseResponse> sampleTestCases = testCaseRepository
				.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(problem.getId())
				.stream()
				.map(this::toSampleTestCaseResponse)
				.toList();

		ProblemMetadata meta = (problemMetadataRepository != null && problem.getId() != null)
				? problemMetadataRepository.findByProblemId(problem.getId()).orElse(null)
				: null;

		return toDetailResponse(problem, subject, sampleTestCases, meta);
	}

	private Map<Long, ProblemMetadata> loadMetadataMap(List<Problem> problems) {
		if (problemMetadataRepository == null || problems.isEmpty()) {
			return Map.of();
		}
		List<Long> ids = problems.stream().map(Problem::getId).filter(id -> id != null).toList();
		if (ids.isEmpty()) {
			return Map.of();
		}
		Map<Long, ProblemMetadata> map = new HashMap<>();
		for (ProblemMetadata pm : problemMetadataRepository.findByProblemIdIn(ids)) {
			if (pm.getProblem() != null && pm.getProblem().getId() != null) {
				map.put(pm.getProblem().getId(), pm);
			}
		}
		return map;
	}

	private boolean matchesPrep(Problem p, ProblemMetadata meta, String normalizedPrep, String prepMarker) {
		if (normalizedPrep == null) {
			return true;
		}
		if (meta != null && meta.getPrepTags() != null && !meta.getPrepTags().isBlank()) {
			if (splitCsv(meta.getPrepTags()).stream().anyMatch(tag -> tag.equalsIgnoreCase(normalizedPrep))) {
				return true;
			}
		}
		return prepMarker != null && p.getStatement() != null && p.getStatement().contains(prepMarker);
	}

	private boolean matchesPattern(ProblemMetadata meta, String normalizedPattern) {
		if (normalizedPattern == null) {
			return true;
		}
		if (meta == null || meta.getInterviewPatterns() == null || meta.getInterviewPatterns().isBlank()) {
			return false;
		}
		return splitCsv(meta.getInterviewPatterns()).stream()
				.anyMatch(tag -> tag.equalsIgnoreCase(normalizedPattern));
	}

	private boolean matchesBeuSemester(ProblemMetadata meta, Integer semester) {
		if (semester == null) {
			return true;
		}
		return meta != null && semester.equals(meta.getBeuSemester());
	}

	private boolean matchesBeuSubjectCode(ProblemMetadata meta, String normalizedCode) {
		if (normalizedCode == null) {
			return true;
		}
		return meta != null && meta.getBeuSubjectCode() != null
				&& meta.getBeuSubjectCode().equalsIgnoreCase(normalizedCode);
	}

	private Integer validateUnit(Integer unitParam) {
		if (unitParam == null) {
			return null;
		}
		if (unitParam < 1 || unitParam > 6) {
			throw new IllegalArgumentException(
					"Invalid unit '" + unitParam + "'. Allowed values: 1 to 6."
			);
		}
		return unitParam;
	}

	private boolean matchesUnit(ProblemMetadata meta, Integer unitParam) {
		if (unitParam == null) {
			return true;
		}
		if (meta == null || meta.getTopicLabel() == null || meta.getTopicLabel().isBlank()) {
			return false;
		}
		String label = meta.getTopicLabel().trim();
		String prefix = "unit " + unitParam;
		String lower = label.toLowerCase(Locale.ROOT);
		if (!lower.startsWith(prefix)) {
			return false;
		}
		if (lower.length() == prefix.length()) {
			return true;
		}
		return !Character.isDigit(lower.charAt(prefix.length()));
	}

	private String normalizePrep(String prepParam) {
		if (prepParam == null || prepParam.isBlank() || prepParam.equalsIgnoreCase("ALL")) {
			return null;
		}
		String upper = prepParam.trim().toUpperCase(Locale.ROOT);
		return switch (upper) {
			case "BEU", "GATE", "INTERVIEW", "FUNDAMENTALS" -> upper;
			default -> throw new IllegalArgumentException(
					"Invalid prep category '" + prepParam + "'. Must be BEU, GATE, INTERVIEW, or FUNDAMENTALS."
			);
		};
	}

	private String resolvePrepMarker(String normalizedPrep) {
		if (normalizedPrep == null) {
			return null;
		}
		return switch (normalizedPrep) {
			case "BEU" -> "BEU Semester Practice";
			case "GATE" -> "GATE Concept Practice";
			case "INTERVIEW" -> "Interview Frequently Tested Concept";
			case "FUNDAMENTALS" -> "Programming Fundamentals";
			default -> null;
		};
	}

	private String normalizeOptional(String raw) {
		if (raw == null || raw.isBlank()) return null;
		return raw.trim().toLowerCase(Locale.ROOT);
	}

	private boolean isTopicVisibleToStudents(Problem problem) {
		return problem.getTopic() == null || Boolean.TRUE.equals(problem.getTopic().getPublished());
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

	private List<String> splitCsv(String csv) {
		if (csv == null || csv.isBlank()) return List.of();
		return Arrays.stream(csv.split(","))
				.map(String::trim)
				.filter(s -> !s.isEmpty())
				.toList();
	}

	private List<String> parseJsonStringList(String json) {
		if (json == null || json.isBlank() || objectMapper == null) return List.of();
		try {
			return objectMapper.readValue(json, new TypeReference<List<String>>() {});
		} catch (Exception ex) {
			return List.of();
		}
	}

	private ProblemResponse toResponse(Problem problem, Subject subject, ProblemMetadata meta) {
		var topic = problem.getTopic();
		return new ProblemResponse(
				problem.getId(),
				problem.getSlug(),
				problem.getTitle(),
				problem.getDifficulty(),
				problem.getXpReward(),
				subject.getSlug(),
				subject.getName(),
				topic != null ? topic.getId() : null,
				topic != null ? topic.getSlug() : null,
				topic != null ? topic.getName() : null,
				meta != null ? meta.getChallengeType() : null,
				meta != null ? meta.getTopicLabel() : null,
				meta != null ? meta.getSubtopic() : null,
				meta != null ? splitCsv(meta.getPrepTags()) : List.of(),
				meta != null ? meta.getProvenanceType() : null,
				meta != null ? meta.getProvenanceLabel() : null,
				meta != null ? meta.getBeuSemester() : null,
				meta != null ? meta.getBeuSubjectCode() : null,
				meta != null ? meta.getGateTopic() : null,
				meta != null ? splitCsv(meta.getInterviewPatterns()) : List.of(),
				meta != null ? meta.getTimeComplexity() : null,
				meta != null ? meta.getSpaceComplexity() : null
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
			List<SampleTestCaseResponse> sampleTestCases,
			ProblemMetadata meta
	) {
		List<String> dbAccepted = meta != null ? splitCsv(meta.getAcceptedLanguages()) : List.of();
		String dbChallengeType = meta != null ? meta.getChallengeType() : null;
		ProblemEditorMetadataService.EditorMetadata editorMeta = editorMetadataService != null
				? editorMetadataService.resolve(problem.getSlug(), subject.getSlug(), dbChallengeType, dbAccepted)
				: ProblemEditorMetadataService.EditorMetadata.EMPTY;
		List<String> effectiveAccepted = !dbAccepted.isEmpty() ? dbAccepted : editorMeta.acceptedLanguages();

		int totalHintsCount = (problemHintRepository != null && problem.getId() != null)
				? (int) problemHintRepository.countByProblemId(problem.getId())
				: 0;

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
				sampleTestCases,
				problem.getExplanation(),
				dbChallengeType != null ? dbChallengeType : editorMeta.problemType(),
				meta != null ? meta.getTopicLabel() : null,
				meta != null ? meta.getSubtopic() : null,
				meta != null ? splitCsv(meta.getPrepTags()) : List.of(),
				meta != null ? meta.getProvenanceType() : null,
				meta != null ? meta.getProvenanceLabel() : null,
				meta != null ? meta.getSourceName() : null,
				meta != null ? meta.getSourceUrl() : null,
				meta != null ? meta.getBeuSemester() : null,
				meta != null ? meta.getBeuSubjectCode() : null,
				meta != null ? meta.getBeuExamYear() : null,
				meta != null ? meta.getBeuQuestionNo() : null,
				meta != null ? meta.getGateTopic() : null,
				meta != null ? meta.getGateExamYear() : null,
				meta != null ? meta.getGateQuestionNo() : null,
				meta != null ? meta.getGateClassification() : null,
				meta != null ? meta.getAlgorithmicConcept() : null,
				meta != null ? splitCsv(meta.getInterviewPatterns()) : List.of(),
				meta != null ? meta.getCompanyTagStatus() : null,
				meta != null ? meta.getTimeComplexity() : null,
				meta != null ? meta.getSpaceComplexity() : null,
				meta != null ? meta.getApproachSummary() : null,
				effectiveAccepted,
				meta != null ? parseJsonStringList(meta.getSampleExplanationsJson()) : List.of(),
				editorMeta.problemType(),
				editorMeta.executionMode(),
				editorMeta.defaultLanguage(),
				editorMeta.entryPoint(),
				editorMeta.requiredClass(),
				editorMeta.requiredMethod(),
				editorMeta.inputMode(),
				editorMeta.outputMode(),
				editorMeta.starterTemplates(),
				editorMeta.starterExplanation(),
				editorMeta.previewHtml(),
				editorMeta.templateVersion(),
				totalHintsCount,
				meta != null ? parseJsonStringList(meta.getTaskStepsJson()) : List.of(),
				meta != null ? parseJsonStringList(meta.getEdgeCasesJson()) : List.of(),
				meta != null ? parseJsonStringList(meta.getLearningObjectivesJson()) : List.of()
		);
	}
}
