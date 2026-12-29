package com.codearena.service;

import com.codearena.dto.Stage21ImportReport;
import com.codearena.dto.Stage21ImportReport.Outcome;
import com.codearena.dto.Stage21ImportReport.Stage21ImportItemResult;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.ProblemMetadata;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemMetadataRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.service.sql.SqlContentPackImportService;
import com.codearena.service.sql.SqlContentPackImportService.DatabaseIdentity;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Additive, idempotent, fail-closed importer for the Stage 21 Master Coding Question Bank
 * (162 new problems expanding the combined bank to 312 JSON problems across 11 subjects).
 *
 * <p>Safety guarantees:
 * <ul>
 *   <li>Never runs automatically on application startup.</li>
 *   <li>Reuses {@link SqlContentPackImportService#verifyLocalDatabaseTarget} to refuse TiDB Cloud,
 *       remote hosts, and {@code prod}/{@code production} profiles.</li>
 *   <li>Supports {@code dryRun=true} to preview exact counts without writing any rows or audit logs.</li>
 *   <li>Never creates new subjects or topics (attaches existing matching topic when present).</li>
 *   <li>Detects duplicate slugs, stable keys, normalized titles, and normalized statements across
 *       all existing problems (V3, Stage 20, admin-created).</li>
 *   <li>Never overwrites conflicting admin edits ({@link Outcome#CONFLICT_SKIPPED}).</li>
 *   <li>Never persists or exposes reference solutions inside any database table or API response.</li>
 * </ul>
 */
@Service
public class Stage21ProblemBankImportService {

	public static final List<String> PACK_RESOURCES = List.of(
			"/content/problems/stage21/c-problems-s21.json",
			"/content/problems/stage21/cpp-problems-s21.json",
			"/content/problems/stage21/java-problems-s21.json",
			"/content/problems/stage21/python-problems-s21.json",
			"/content/problems/stage21/javascript-problems-s21.json",
			"/content/problems/stage21/dsa-part1-problems-s21.json",
			"/content/problems/stage21/dsa-part2-problems-s21.json",
			"/content/problems/stage21/dbms-problems-s21.json",
			"/content/problems/stage21/html-problems-s21.json",
			"/content/problems/stage21/css-problems-s21.json",
			"/content/problems/stage21/os-problems-s21.json",
			"/content/problems/stage21/computer-networks-problems-s21.json"
	);

	private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");
	private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9\\s]");
	private static final Pattern MULTI_SPACE = Pattern.compile("\\s+");

	private final DataSource dataSource;
	private final Environment environment;
	private final SubjectRepository subjectRepository;
	private final TopicRepository topicRepository;
	private final ProblemRepository problemRepository;
	private final ProblemMetadataRepository problemMetadataRepository;
	private final TestCaseRepository testCaseRepository;
	private final AdminAuditService adminAuditService;
	private final ObjectMapper objectMapper;
	private final TransactionTemplate requiresNewTx;
	private ProblemHintImportSupport hintImportSupport;

	@org.springframework.beans.factory.annotation.Autowired(required = false)
	public void setHintImportSupport(ProblemHintImportSupport hintImportSupport) {
		this.hintImportSupport = hintImportSupport;
	}

	public Stage21ProblemBankImportService(
			DataSource dataSource,
			Environment environment,
			SubjectRepository subjectRepository,
			TopicRepository topicRepository,
			ProblemRepository problemRepository,
			ProblemMetadataRepository problemMetadataRepository,
			TestCaseRepository testCaseRepository,
			AdminAuditService adminAuditService,
			ObjectMapper objectMapper,
			PlatformTransactionManager transactionManager
	) {
		this.dataSource = dataSource;
		this.environment = environment;
		this.subjectRepository = subjectRepository;
		this.topicRepository = topicRepository;
		this.problemRepository = problemRepository;
		this.problemMetadataRepository = problemMetadataRepository;
		this.testCaseRepository = testCaseRepository;
		this.adminAuditService = adminAuditService;
		this.objectMapper = objectMapper;
		this.requiresNewTx = new TransactionTemplate(transactionManager);
		this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public Stage21ImportReport importStage21Bank(String adminEmail, boolean dryRun) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		DatabaseIdentity db = verifyCurrentConnectionIsLocal();

		// Preload existing titles & statements for cross-bank duplicate detection
		Map<String, Problem> existingByNormalizedTitle = new HashMap<>();
		Map<String, Problem> existingByNormalizedStatement = new HashMap<>();
		for (Problem existing : problemRepository.findAll()) {
			String nt = normalize(existing.getTitle());
			String ns = normalize(existing.getStatement());
			if (!nt.isEmpty()) existingByNormalizedTitle.putIfAbsent(nt, existing);
			if (!ns.isEmpty()) existingByNormalizedStatement.putIfAbsent(ns, existing);
		}

		int totalInBank = 0;
		int createdCount = 0;
		int createdTestCasesCount = 0;
		int createdMetadataCount = 0;
		int alreadyIdenticalCount = 0;
		int duplicateSkippedCount = 0;
		int conflictSkippedCount = 0;
		int failedCount = 0;
		List<Stage21ImportItemResult> items = new ArrayList<>();
		Set<String> dryRunSeenSlugs = dryRun ? new HashSet<>() : null;
		Set<String> dryRunSeenStableKeys = dryRun ? new HashSet<>() : null;
		Set<String> dryRunSeenTitles = dryRun ? new HashSet<>() : null;
		Set<String> dryRunSeenStatements = dryRun ? new HashSet<>() : null;

		for (String resource : PACK_RESOURCES) {
			JsonNode array = loadJsonArray(resource);
			for (JsonNode node : array) {
				totalInBank++;
				SingleResult single;
				try {
					if (dryRun) {
						single = previewProblem(
								node,
								existingByNormalizedTitle,
								existingByNormalizedStatement,
								dryRunSeenSlugs,
								dryRunSeenStableKeys,
								dryRunSeenTitles,
								dryRunSeenStatements
						);
					} else {
						single = requiresNewTx.execute(status ->
								processProblem(node, existingByNormalizedTitle, existingByNormalizedStatement));
					}
					if (single == null) {
						throw new IllegalStateException("Transaction returned null while importing from " + resource);
					}
				} catch (Exception ex) {
					failedCount++;
					String sk = node.path("stableKey").asText("");
					String sl = node.path("slug").asText("");
					String su = node.path("subjectSlug").asText("");
					items.add(new Stage21ImportItemResult(sk, sl, su, null, Outcome.FAILED, ex.getMessage()));
					continue;
				}
				items.add(single.item());
				createdTestCasesCount += single.createdTestCases();
				createdMetadataCount += single.createdMetadata();
				switch (single.item().outcome()) {
					case WOULD_CREATE, CREATED -> createdCount++;
					case ALREADY_IDENTICAL -> alreadyIdenticalCount++;
					case DUPLICATE_SKIPPED -> duplicateSkippedCount++;
					case CONFLICT_SKIPPED -> conflictSkippedCount++;
					case FAILED -> failedCount++;
				}
			}
		}

		if (!dryRun) {
			String metadata = "{\"bank\":\"stage21\",\"total\":" + totalInBank
					+ ",\"created\":" + createdCount
					+ ",\"createdTestCases\":" + createdTestCasesCount
					+ ",\"createdMetadata\":" + createdMetadataCount
					+ ",\"alreadyIdentical\":" + alreadyIdenticalCount
					+ ",\"duplicateSkipped\":" + duplicateSkippedCount
					+ ",\"conflictSkipped\":" + conflictSkippedCount
					+ ",\"failed\":" + failedCount
					+ ",\"database\":\"" + escapeJson(db.databaseName()) + "\"}";
			adminAuditService.recordAction(admin, "PROBLEM_BANK_IMPORTED", "PROBLEM_BANK", null, metadata);
		}

		return new Stage21ImportReport(
				dryRun,
				db.productName(),
				db.productVersion(),
				db.databaseName(),
				totalInBank,
				createdCount,
				createdTestCasesCount,
				createdMetadataCount,
				alreadyIdenticalCount,
				duplicateSkippedCount,
				conflictSkippedCount,
				failedCount,
				List.copyOf(items)
		);
	}

	private record SingleResult(Stage21ImportItemResult item, int createdTestCases, int createdMetadata) {}
	private record NormalizedCase(String inputData, String expectedOutput, boolean sample, int orderIndex) {}

	private SingleResult previewProblem(
			JsonNode node,
			Map<String, Problem> byTitle,
			Map<String, Problem> byStmt,
			Set<String> seenSlugs,
			Set<String> seenStableKeys,
			Set<String> seenTitles,
			Set<String> seenStatements
	) {
		ParsedProblem p = parseProblem(node);
		String normSlug = p.slug().toLowerCase(Locale.ROOT);
		String normTitle = normalize(p.title());
		String normStmt = normalize(p.statement());

		Optional<Problem> existingOpt = problemRepository.findBySlugIgnoreCase(p.slug());
		if (existingOpt.isPresent()) {
			return evaluateExisting(existingOpt.get(), p);
		}
		Optional<ProblemMetadata> byKey = problemMetadataRepository.findByStableKey(p.stableKey());
		if (byKey.isPresent()) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), byKey.get().getProblem().getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Stable key already linked to problem '" + byKey.get().getProblem().getSlug() + "'."
			), 0, 0);
		}
		Problem dupTitle = byTitle.get(normTitle);
		if (dupTitle != null) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), dupTitle.getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Normalized title matches existing problem '" + dupTitle.getSlug() + "'."
			), 0, 0);
		}
		Problem dupStmt = byStmt.get(normStmt);
		if (dupStmt != null) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), dupStmt.getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Normalized statement matches existing problem '" + dupStmt.getSlug() + "'."
			), 0, 0);
		}
		if (!seenSlugs.add(normSlug)
				|| !seenStableKeys.add(p.stableKey())
				|| (!normTitle.isEmpty() && !seenTitles.add(normTitle))
				|| (!normStmt.isEmpty() && !seenStatements.add(normStmt))) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), null,
					Outcome.DUPLICATE_SKIPPED,
					"Intra-bank duplicate slug, stable key, title, or statement detected in Stage 21 pack."
			), 0, 0);
		}
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), null,
				Outcome.WOULD_CREATE,
				"Would create problem with " + p.expectedCases().size() + " test case(s) and structured metadata."
		), p.expectedCases().size(), 1);
	}

	private SingleResult processProblem(
			JsonNode node,
			Map<String, Problem> byTitle,
			Map<String, Problem> byStmt
	) {
		ParsedProblem p = parseProblem(node);

		Optional<Problem> existingOpt = problemRepository.findBySlugIgnoreCase(p.slug());
		if (existingOpt.isPresent()) {
			return evaluateExisting(existingOpt.get(), p);
		}

		Optional<ProblemMetadata> byKey = problemMetadataRepository.findByStableKey(p.stableKey());
		if (byKey.isPresent()) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), byKey.get().getProblem().getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Stable key already linked to problem '" + byKey.get().getProblem().getSlug() + "'."
			), 0, 0);
		}

		Problem dupTitle = byTitle.get(normalize(p.title()));
		if (dupTitle != null) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), dupTitle.getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Normalized title matches existing problem '" + dupTitle.getSlug() + "'."
			), 0, 0);
		}

		Problem dupStmt = byStmt.get(normalize(p.statement()));
		if (dupStmt != null) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), dupStmt.getId(),
					Outcome.DUPLICATE_SKIPPED,
					"Normalized statement matches existing problem '" + dupStmt.getSlug() + "'."
			), 0, 0);
		}

		Problem problem = new Problem();
		problem.setSubject(p.subject());
		problem.setTopic(p.topic());
		problem.setSlug(p.slug());
		problem.setTitle(p.title());
		problem.setDifficulty(p.difficulty());
		problem.setStatement(p.statement());
		problem.setConstraintsText(p.constraintsText());
		problem.setInputFormat(p.inputFormat());
		problem.setOutputFormat(p.outputFormat());
		problem.setSampleInput(p.sampleInput());
		problem.setSampleOutput(p.sampleOutput());
		problem.setExplanation(p.explanation());
		problem.setXpReward(p.xpReward());
		problem.setDisplayOrder(p.displayOrder());
		problem.setPublished(p.published());
		problem.setUpdatedAt(Instant.now());

		Problem saved = problemRepository.save(problem);

		for (NormalizedCase tc : p.expectedCases()) {
			TestCase entity = new TestCase();
			entity.setProblem(saved);
			entity.setInputData(tc.inputData());
			entity.setExpectedOutput(tc.expectedOutput());
			entity.setSample(tc.sample());
			entity.setOrderIndex(tc.orderIndex());
			testCaseRepository.save(entity);
		}

		ProblemMetadata meta = buildMetadata(saved, p);
		ProblemMetadata savedMeta = problemMetadataRepository.save(meta);
		if (hintImportSupport != null) {
			hintImportSupport.fillMissingStructuredMetadata(savedMeta, node);
			hintImportSupport.seedMissingHints(saved, node.get("hints"));
		}

		byTitle.putIfAbsent(normalize(saved.getTitle()), saved);
		byStmt.putIfAbsent(normalize(saved.getStatement()), saved);

		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), saved.getId(),
				Outcome.CREATED,
				"Created problem with " + p.expectedCases().size() + " test case(s) and metadata."
		), p.expectedCases().size(), 1);
	}

	private SingleResult evaluateExisting(Problem existing, ParsedProblem p) {
		List<TestCase> existingCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(existing.getId());
		List<String> diffs = findConflicts(existing, existingCases, p);
		Optional<ProblemMetadata> metaOpt = problemMetadataRepository.findByProblemId(existing.getId());
		if (metaOpt.isEmpty()) {
			diffs.add("missingMetadata");
		} else {
			ProblemMetadata m = metaOpt.get();
			if (!Objects.equals(m.getStableKey(), p.stableKey())) diffs.add("stableKey");
			if (!Objects.equals(m.getProvenanceType(), p.provenanceType())) diffs.add("provenanceType");
			if (!Objects.equals(m.getPrepTags(), p.prepTags())) diffs.add("prepTags");
		}
		if (diffs.isEmpty()) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), existing.getId(),
					Outcome.ALREADY_IDENTICAL,
					"Problem, metadata, and " + existingCases.size() + " test case(s) match Stage 21 bank."
			), 0, 0);
		}
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), existing.getId(),
				Outcome.CONFLICT_SKIPPED,
				"Preserved existing problem; differences in: " + String.join(", ", diffs)
		), 0, 0);
	}

	private record ParsedProblem(
			String stableKey,
			String packId,
			String slug,
			String subjectSlug,
			Subject subject,
			Topic topic,
			String title,
			Difficulty difficulty,
			String statement,
			String constraintsText,
			String inputFormat,
			String outputFormat,
			String sampleInput,
			String sampleOutput,
			String explanation,
			int xpReward,
			int displayOrder,
			boolean published,
			String challengeType,
			String topicLabel,
			String subtopic,
			String prepTags,
			String provenanceType,
			String provenanceLabel,
			String sourceName,
			String sourceUrl,
			Integer beuSemester,
			String beuSubjectCode,
			Integer beuExamYear,
			String beuQuestionNo,
			String gateTopic,
			Integer gateExamYear,
			String gateQuestionNo,
			String gateClassification,
			String algorithmicConcept,
			String interviewPatterns,
			String companyTagStatus,
			String companyTags,
			String timeComplexity,
			String spaceComplexity,
			String approachSummary,
			String acceptedLanguages,
			String sampleExplanationsJson,
			String edgeCasesJson,
			List<NormalizedCase> expectedCases
	) {}

	private ParsedProblem parseProblem(JsonNode node) {
		String stableKey = node.path("stableKey").asText("").trim();
		if (stableKey.isEmpty()) {
			throw new IllegalArgumentException("Missing stableKey in Stage 21 pack entry.");
		}
		String slug = node.path("slug").asText("").trim().toLowerCase(Locale.ROOT);
		if (!SLUG_PATTERN.matcher(slug).matches() || slug.length() < 2 || slug.length() > 120) {
			throw new IllegalArgumentException("Invalid problem slug in Stage 21 bank: " + slug);
		}
		String subjectSlug = node.path("subjectSlug").asText("").trim().toLowerCase(Locale.ROOT);
		Subject subject = subjectRepository.findBySlugIgnoreCase(subjectSlug)
				.orElseThrow(() -> new ResourceNotFoundException(
						"Existing subject '" + subjectSlug + "' not found for problem '" + slug + "'."
				));

		String topicSlug = trimToNull(textOrNull(node, "topicSlug"));
		Topic topic = null;
		if (topicSlug != null) {
			topic = topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(subject.getId()).stream()
					.filter(t -> t.getSlug() != null && t.getSlug().equalsIgnoreCase(topicSlug))
					.findFirst()
					.orElse(null);
		}

		List<NormalizedCase> expectedCases = parseCases(slug, node.get("testCases"));
		return new ParsedProblem(
				stableKey,
				node.path("packId").asText("stage21-master-bank"),
				slug,
				subjectSlug,
				subject,
				topic,
				node.path("title").asText().trim(),
				Difficulty.valueOf(node.path("difficulty").asText().toUpperCase(Locale.ROOT)),
				node.path("statement").asText().trim(),
				trimToNull(textOrNull(node, "constraintsText")),
				trimToNull(textOrNull(node, "inputFormat")),
				trimToNull(textOrNull(node, "outputFormat")),
				trimToNull(textOrNull(node, "sampleInput")),
				trimToNull(textOrNull(node, "sampleOutput")),
				trimToNull(textOrNull(node, "explanation")),
				node.path("xpReward").asInt(10),
				node.path("displayOrder").asInt(0),
				node.path("published").asBoolean(true),
				node.path("challengeType").asText("CODING"),
				trimToNull(textOrNull(node, "topicLabel")),
				trimToNull(textOrNull(node, "subtopic")),
				joinArray(node.get("prepCategories")),
				node.path("provenanceType").asText("ORIGINAL_INTERVIEW_PRACTICE"),
				node.path("provenanceLabel").asText("Original practice"),
				trimToNull(textOrNull(node, "sourceName")),
				trimToNull(textOrNull(node, "sourceUrl")),
				intOrNull(node, "beuSemester"),
				trimToNull(textOrNull(node, "beuSubjectCode")),
				intOrNull(node, "beuExamYear"),
				trimToNull(textOrNull(node, "beuQuestionNo")),
				trimToNull(textOrNull(node, "gateTopic")),
				intOrNull(node, "gateExamYear"),
				trimToNull(textOrNull(node, "gateQuestionNo")),
				trimToNull(textOrNull(node, "gateClassification")),
				trimToNull(textOrNull(node, "algorithmicConcept")),
				trimToNull(joinArray(node.get("interviewPatterns"))),
				trimToNull(textOrNull(node, "companyTagStatus")),
				trimToNull(joinArray(node.get("companyTags"))),
				trimToNull(textOrNull(node, "timeComplexity")),
				trimToNull(textOrNull(node, "spaceComplexity")),
				trimToNull(textOrNull(node, "approachSummary")),
				trimToNull(joinArray(node.get("acceptedLanguages"))),
				node.has("sampleExplanations") && !node.get("sampleExplanations").isNull()
						? node.get("sampleExplanations").toString() : null,
				node.has("edgeCases") && !node.get("edgeCases").isNull()
						? node.get("edgeCases").toString() : null,
				expectedCases
		);
	}

	private ProblemMetadata buildMetadata(Problem saved, ParsedProblem p) {
		ProblemMetadata m = new ProblemMetadata();
		m.setProblem(saved);
		m.setStableKey(p.stableKey());
		m.setPackId(p.packId());
		m.setChallengeType(p.challengeType());
		m.setTopicLabel(p.topicLabel());
		m.setSubtopic(p.subtopic());
		m.setPrepTags(p.prepTags());
		m.setProvenanceType(p.provenanceType());
		m.setProvenanceLabel(p.provenanceLabel());
		m.setSourceName(p.sourceName());
		m.setSourceUrl(p.sourceUrl());
		m.setBeuSemester(p.beuSemester());
		m.setBeuSubjectCode(p.beuSubjectCode());
		m.setBeuExamYear(p.beuExamYear());
		m.setBeuQuestionNo(p.beuQuestionNo());
		m.setGateTopic(p.gateTopic());
		m.setGateExamYear(p.gateExamYear());
		m.setGateQuestionNo(p.gateQuestionNo());
		m.setGateClassification(p.gateClassification());
		m.setAlgorithmicConcept(p.algorithmicConcept());
		m.setInterviewPatterns(p.interviewPatterns());
		m.setCompanyTagStatus(p.companyTagStatus());
		m.setCompanyTags(p.companyTags());
		m.setTimeComplexity(p.timeComplexity());
		m.setSpaceComplexity(p.spaceComplexity());
		m.setApproachSummary(p.approachSummary());
		m.setAcceptedLanguages(p.acceptedLanguages());
		m.setSampleExplanationsJson(p.sampleExplanationsJson());
		m.setEdgeCasesJson(p.edgeCasesJson());
		m.setUpdatedAt(Instant.now());
		return m;
	}

	private List<String> findConflicts(Problem existing, List<TestCase> existingCases, ParsedProblem p) {
		List<String> diffs = new ArrayList<>();
		Long existingTopicId = existing.getTopic() != null ? existing.getTopic().getId() : null;
		Long expectedTopicId = p.topic() != null ? p.topic().getId() : null;
		if (!Objects.equals(existing.getSubject().getId(), p.subject().getId())) diffs.add("subject");
		if (!Objects.equals(existingTopicId, expectedTopicId)) diffs.add("topic");
		if (!Objects.equals(existing.getTitle(), p.title())) diffs.add("title");
		if (!Objects.equals(existing.getDifficulty(), p.difficulty())) diffs.add("difficulty");
		if (!Objects.equals(existing.getStatement(), p.statement())) diffs.add("statement");
		if (!Objects.equals(existing.getConstraintsText(), p.constraintsText())) diffs.add("constraintsText");
		if (!Objects.equals(existing.getInputFormat(), p.inputFormat())) diffs.add("inputFormat");
		if (!Objects.equals(existing.getOutputFormat(), p.outputFormat())) diffs.add("outputFormat");
		if (!Objects.equals(existing.getSampleInput(), p.sampleInput())) diffs.add("sampleInput");
		if (!Objects.equals(existing.getSampleOutput(), p.sampleOutput())) diffs.add("sampleOutput");
		if (!Objects.equals(existing.getExplanation(), p.explanation())) diffs.add("explanation");
		if (!Objects.equals(existing.getXpReward(), p.xpReward())) diffs.add("xpReward");
		if (!Objects.equals(existing.getDisplayOrder(), p.displayOrder())) diffs.add("displayOrder");
		if (!Objects.equals(Boolean.TRUE.equals(existing.getPublished()), p.published())) diffs.add("published");

		if (existingCases.size() != p.expectedCases().size()) {
			diffs.add("testCasesCount");
		} else {
			List<NormalizedCase> cur = existingCases.stream()
					.map(tc -> new NormalizedCase(
							tc.getInputData(),
							tc.getExpectedOutput(),
							Boolean.TRUE.equals(tc.getSample()),
							tc.getOrderIndex() != null ? tc.getOrderIndex() : 0
					))
					.sorted(Comparator.comparingInt(NormalizedCase::orderIndex))
					.toList();
			for (int i = 0; i < p.expectedCases().size(); i++) {
				if (!cur.get(i).equals(p.expectedCases().get(i))) {
					diffs.add("testCase[" + p.expectedCases().get(i).orderIndex() + "]");
				}
			}
		}
		return diffs;
	}

	private List<NormalizedCase> parseCases(String slug, JsonNode arr) {
		if (arr == null || !arr.isArray() || arr.isEmpty()) {
			throw new IllegalArgumentException("Problem '" + slug + "' must define test cases.");
		}
		List<NormalizedCase> list = new ArrayList<>(arr.size());
		for (JsonNode tc : arr) {
			String inp = tc.path("inputData").asText("");
			String out = tc.path("expectedOutput").asText("");
			boolean sample = tc.path("sample").asBoolean(false);
			int orderIdx = tc.path("orderIndex").asInt(0);
			if (out.isBlank()) {
				throw new IllegalArgumentException("Problem '" + slug + "' has a blank expectedOutput.");
			}
			list.add(new NormalizedCase(inp, out, sample, orderIdx));
		}
		list.sort(Comparator.comparingInt(NormalizedCase::orderIndex));
		return list;
	}

	private DatabaseIdentity verifyCurrentConnectionIsLocal() {
		try (Connection conn = dataSource.getConnection()) {
			DatabaseMetaData meta = conn.getMetaData();
			return SqlContentPackImportService.verifyLocalDatabaseTarget(
					meta.getURL(),
					meta.getDatabaseProductName(),
					meta.getDatabaseProductVersion(),
					conn.getCatalog(),
					environment.getActiveProfiles()
			);
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Could not verify target database identity; refusing Stage 21 import.", ex);
		}
	}

	private JsonNode loadJsonArray(String resource) {
		try (InputStream is = getClass().getResourceAsStream(resource)) {
			if (is == null) {
				throw new IllegalStateException("Stage 21 pack resource not found: " + resource);
			}
			JsonNode root = objectMapper.readTree(is);
			if (root == null || !root.isArray()) {
				throw new IllegalStateException("Stage 21 pack resource must be a JSON array: " + resource);
			}
			return root;
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Failed to read Stage 21 pack resource: " + resource, ex);
		}
	}

	private String normalize(String text) {
		if (text == null) return "";
		String lower = NON_ALNUM.matcher(text.toLowerCase(Locale.ROOT)).replaceAll(" ");
		return MULTI_SPACE.matcher(lower).replaceAll(" ").trim();
	}

	private String textOrNull(JsonNode node, String field) {
		JsonNode child = node.path(field);
		return (child.isMissingNode() || child.isNull()) ? null : child.asText(null);
	}

	private Integer intOrNull(JsonNode node, String field) {
		JsonNode child = node.path(field);
		return (child.isMissingNode() || child.isNull() || !child.isNumber()) ? null : child.asInt();
	}

	private String joinArray(JsonNode arr) {
		if (arr == null || !arr.isArray() || arr.isEmpty()) return "";
		List<String> vals = new ArrayList<>(arr.size());
		for (JsonNode n : arr) {
			String s = n.asText("").trim();
			if (!s.isEmpty()) vals.add(s);
		}
		return String.join(",", vals);
	}

	private String trimToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private String escapeJson(String value) {
		return value.replace("\\", "\\\\").replace("\"", "\\\"");
	}
}
