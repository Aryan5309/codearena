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
 * Additive, idempotent, fail-closed importer for the 60 Essential BEU 3rd-Semester Java OOPs
 * problems (10 per unit across Units 1–6).
 *
 * <p>Safety guarantees match {@link Stage21ProblemBankImportService}:
 * <ul>
 *   <li>Never runs automatically on application startup.</li>
 *   <li>Refuses TiDB Cloud, remote hosts, and {@code prod}/{@code production} profiles.</li>
 *   <li>Never modifies or overwrites existing problems (V3, Stage 20, Stage 21, or admin edits).</li>
 *   <li>Supports {@code dryRun=true} with zero DB writes or audit entries.</li>
 *   <li>Never persists reference solutions inside any database table.</li>
 * </ul>
 */
@Service
public class BeuJava60ProblemBankImportService {

	public static final List<String> PACK_RESOURCES = List.of(
			"/content/problems/beu_java60/beu-java60-unit1.json",
			"/content/problems/beu_java60/beu-java60-unit2.json",
			"/content/problems/beu_java60/beu-java60-unit3.json",
			"/content/problems/beu_java60/beu-java60-unit4.json",
			"/content/problems/beu_java60/beu-java60-unit5.json",
			"/content/problems/beu_java60/beu-java60-unit6.json"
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

	public BeuJava60ProblemBankImportService(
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

	public Stage21ImportReport importBeuJava60Bank(String adminEmail, boolean dryRun) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		DatabaseIdentity db = verifyCurrentConnectionIsLocal();

		Map<String, Problem> existingByTitle = new HashMap<>();
		Map<String, Problem> existingByStmt = new HashMap<>();
		for (Problem existing : problemRepository.findAll()) {
			String nt = normalize(existing.getTitle());
			String ns = normalize(existing.getStatement());
			if (!nt.isEmpty()) existingByTitle.putIfAbsent(nt, existing);
			if (!ns.isEmpty()) existingByStmt.putIfAbsent(ns, existing);
		}

		int total = 0;
		int created = 0;
		int createdTestCases = 0;
		int createdMetadata = 0;
		int alreadyIdentical = 0;
		int duplicateSkipped = 0;
		int conflictSkipped = 0;
		int failed = 0;
		List<Stage21ImportItemResult> items = new ArrayList<>();
		Set<String> seenSlugs = dryRun ? new HashSet<>() : null;
		Set<String> seenKeys = dryRun ? new HashSet<>() : null;
		Set<String> seenTitles = dryRun ? new HashSet<>() : null;
		Set<String> seenStmts = dryRun ? new HashSet<>() : null;

		for (String resource : PACK_RESOURCES) {
			JsonNode array = loadJsonArray(resource);
			for (JsonNode node : array) {
				total++;
				SingleResult single;
				try {
					if (dryRun) {
						single = previewProblem(node, existingByTitle, existingByStmt,
								seenSlugs, seenKeys, seenTitles, seenStmts);
					} else {
						single = requiresNewTx.execute(status ->
								processProblem(node, existingByTitle, existingByStmt));
					}
					if (single == null) {
						throw new IllegalStateException("Transaction returned null for " + resource);
					}
				} catch (Exception ex) {
					failed++;
					items.add(new Stage21ImportItemResult(
							node.path("stableKey").asText(""),
							node.path("slug").asText(""),
							node.path("subjectSlug").asText(""),
							null,
							Outcome.FAILED,
							ex.getMessage()
					));
					continue;
				}
				items.add(single.item());
				createdTestCases += single.createdTestCases();
				createdMetadata += single.createdMetadata();
				switch (single.item().outcome()) {
					case WOULD_CREATE, CREATED -> created++;
					case ALREADY_IDENTICAL -> alreadyIdentical++;
					case DUPLICATE_SKIPPED -> duplicateSkipped++;
					case CONFLICT_SKIPPED -> conflictSkipped++;
					case FAILED -> failed++;
				}
			}
		}

		if (!dryRun) {
			String metadata = "{\"bank\":\"beu-java-60-essential\",\"total\":" + total
					+ ",\"created\":" + created
					+ ",\"createdTestCases\":" + createdTestCases
					+ ",\"createdMetadata\":" + createdMetadata
					+ ",\"alreadyIdentical\":" + alreadyIdentical
					+ ",\"duplicateSkipped\":" + duplicateSkipped
					+ ",\"conflictSkipped\":" + conflictSkipped
					+ ",\"failed\":" + failed
					+ ",\"database\":\"" + escapeJson(db.databaseName()) + "\"}";
			adminAuditService.recordAction(admin, "PROBLEM_BANK_IMPORTED", "PROBLEM_BANK", null, metadata);
		}

		return new Stage21ImportReport(
				dryRun,
				db.productName(),
				db.productVersion(),
				db.databaseName(),
				total,
				created,
				createdTestCases,
				createdMetadata,
				alreadyIdentical,
				duplicateSkipped,
				conflictSkipped,
				failed,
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
			Set<String> seenKeys,
			Set<String> seenTitles,
			Set<String> seenStmts
	) {
		ParsedProblem p = parseProblem(node);
		Optional<Problem> existing = problemRepository.findBySlugIgnoreCase(p.slug());
		if (existing.isPresent()) return evaluateExisting(existing.get(), p);
		Optional<ProblemMetadata> byKey = problemMetadataRepository.findByStableKey(p.stableKey());
		if (byKey.isPresent()) {
			return dup(p, byKey.get().getProblem().getId(), "Stable key already exists.");
		}
		String nt = normalize(p.title()), ns = normalize(p.statement());
		if (byTitle.containsKey(nt)) return dup(p, byTitle.get(nt).getId(), "Title matches existing problem.");
		if (byStmt.containsKey(ns)) return dup(p, byStmt.get(ns).getId(), "Statement matches existing problem.");
		if (!seenSlugs.add(p.slug()) || !seenKeys.add(p.stableKey())
				|| (!nt.isEmpty() && !seenTitles.add(nt))
				|| (!ns.isEmpty() && !seenStmts.add(ns))) {
			return dup(p, null, "Intra-bank duplicate detected.");
		}
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), null,
				Outcome.WOULD_CREATE, "Would create with " + p.expectedCases().size() + " test cases."
		), p.expectedCases().size(), 1);
	}

	private SingleResult processProblem(JsonNode node, Map<String, Problem> byTitle, Map<String, Problem> byStmt) {
		ParsedProblem p = parseProblem(node);
		Optional<Problem> existing = problemRepository.findBySlugIgnoreCase(p.slug());
		if (existing.isPresent()) return evaluateExisting(existing.get(), p);
		Optional<ProblemMetadata> byKey = problemMetadataRepository.findByStableKey(p.stableKey());
		if (byKey.isPresent()) return dup(p, byKey.get().getProblem().getId(), "Stable key already exists.");
		String nt = normalize(p.title()), ns = normalize(p.statement());
		if (byTitle.containsKey(nt)) return dup(p, byTitle.get(nt).getId(), "Title matches existing problem.");
		if (byStmt.containsKey(ns)) return dup(p, byStmt.get(ns).getId(), "Statement matches existing problem.");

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

		ProblemMetadata meta = new ProblemMetadata();
		meta.setProblem(saved);
		meta.setStableKey(p.stableKey());
		meta.setPackId(p.packId());
		meta.setChallengeType(p.challengeType());
		meta.setTopicLabel(p.topicLabel());
		meta.setSubtopic(p.subtopic());
		meta.setPrepTags(p.prepTags());
		meta.setProvenanceType(p.provenanceType());
		meta.setProvenanceLabel(p.provenanceLabel());
		meta.setSourceName(p.sourceName());
		meta.setSourceUrl(p.sourceUrl());
		meta.setBeuSemester(p.beuSemester());
		meta.setBeuSubjectCode(p.beuSubjectCode());
		meta.setAlgorithmicConcept(p.algorithmicConcept());
		meta.setInterviewPatterns(p.interviewPatterns());
		meta.setCompanyTagStatus(p.companyTagStatus());
		meta.setTimeComplexity(p.timeComplexity());
		meta.setSpaceComplexity(p.spaceComplexity());
		meta.setApproachSummary(p.approachSummary());
		meta.setAcceptedLanguages(p.acceptedLanguages());
		meta.setSampleExplanationsJson(p.sampleExplanationsJson());
		meta.setEdgeCasesJson(p.edgeCasesJson());
		meta.setUpdatedAt(Instant.now());
		ProblemMetadata savedMeta = problemMetadataRepository.save(meta);
		if (hintImportSupport != null) {
			hintImportSupport.fillMissingStructuredMetadata(savedMeta, node);
			hintImportSupport.seedMissingHints(saved, node.get("hints"));
		}

		byTitle.putIfAbsent(nt, saved);
		byStmt.putIfAbsent(ns, saved);
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), saved.getId(),
				Outcome.CREATED, "Created with " + p.expectedCases().size() + " test cases."
		), p.expectedCases().size(), 1);
	}

	private SingleResult evaluateExisting(Problem existing, ParsedProblem p) {
		List<TestCase> existingCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(existing.getId());
		List<String> diffs = new ArrayList<>();
		Long existingTopicId = existing.getTopic() != null ? existing.getTopic().getId() : null;
		Long expectedTopicId = p.topic() != null ? p.topic().getId() : null;
		if (!Objects.equals(existing.getSubject().getId(), p.subject().getId())) diffs.add("subject");
		if (!Objects.equals(existingTopicId, expectedTopicId)) diffs.add("topic");
		if (!Objects.equals(existing.getTitle(), p.title())) diffs.add("title");
		if (!Objects.equals(existing.getDifficulty(), p.difficulty())) diffs.add("difficulty");
		if (!Objects.equals(existing.getStatement(), p.statement())) diffs.add("statement");
		if (!Objects.equals(existing.getXpReward(), p.xpReward())) diffs.add("xpReward");
		if (existingCases.size() != p.expectedCases().size()) {
			diffs.add("testCasesCount");
		} else {
			List<NormalizedCase> cur = existingCases.stream()
					.map(tc -> new NormalizedCase(tc.getInputData(), tc.getExpectedOutput(),
							Boolean.TRUE.equals(tc.getSample()), tc.getOrderIndex() != null ? tc.getOrderIndex() : 0))
					.sorted(Comparator.comparingInt(NormalizedCase::orderIndex))
					.toList();
			for (int i = 0; i < p.expectedCases().size(); i++) {
				if (!cur.get(i).equals(p.expectedCases().get(i))) diffs.add("testCase[" + i + "]");
			}
		}
		Optional<ProblemMetadata> metaOpt = problemMetadataRepository.findByProblemId(existing.getId());
		if (metaOpt.isEmpty() || !Objects.equals(metaOpt.get().getStableKey(), p.stableKey())) {
			diffs.add("metadata");
		}
		if (diffs.isEmpty()) {
			return new SingleResult(new Stage21ImportItemResult(
					p.stableKey(), p.slug(), p.subjectSlug(), existing.getId(),
					Outcome.ALREADY_IDENTICAL, "Matches BEU Java 60 bank."
			), 0, 0);
		}
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), existing.getId(),
				Outcome.CONFLICT_SKIPPED, "Preserved existing; diffs: " + String.join(", ", diffs)
		), 0, 0);
	}

	private SingleResult dup(ParsedProblem p, Long existingId, String reason) {
		return new SingleResult(new Stage21ImportItemResult(
				p.stableKey(), p.slug(), p.subjectSlug(), existingId,
				Outcome.DUPLICATE_SKIPPED, reason
		), 0, 0);
	}

	private record ParsedProblem(
			String stableKey, String packId, String slug, String subjectSlug, Subject subject, Topic topic,
			String title, Difficulty difficulty, String statement, String constraintsText, String inputFormat,
			String outputFormat, String sampleInput, String sampleOutput, String explanation,
			int xpReward, int displayOrder, boolean published, String challengeType,
			String topicLabel, String subtopic, String prepTags, String provenanceType, String provenanceLabel,
			String sourceName, String sourceUrl, Integer beuSemester, String beuSubjectCode,
			String algorithmicConcept, String interviewPatterns, String companyTagStatus,
			String timeComplexity, String spaceComplexity, String approachSummary,
			String acceptedLanguages, String sampleExplanationsJson, String edgeCasesJson,
			List<NormalizedCase> expectedCases
	) {}

	private ParsedProblem parseProblem(JsonNode node) {
		String stableKey = node.path("stableKey").asText("").trim();
		String slug = node.path("slug").asText("").trim().toLowerCase(Locale.ROOT);
		if (stableKey.isEmpty() || !SLUG_PATTERN.matcher(slug).matches() || slug.length() > 120) {
			throw new IllegalArgumentException("Invalid stableKey/slug in BEU Java 60 pack: " + slug);
		}
		String subjectSlug = node.path("subjectSlug").asText("").trim().toLowerCase(Locale.ROOT);
		if (!"java".equals(subjectSlug)) {
			throw new IllegalArgumentException("BEU Java 60 pack must only target 'java', got: " + subjectSlug);
		}
		Subject subject = subjectRepository.findBySlugIgnoreCase(subjectSlug)
				.orElseThrow(() -> new ResourceNotFoundException("Subject 'java' not found."));
		String topicSlug = trimToNull(textOrNull(node, "topicSlug"));
		Topic topic = topicSlug == null ? null : topicRepository
				.findBySubjectIdOrderByDisplayOrderAscNameAsc(subject.getId()).stream()
				.filter(t -> t.getSlug() != null && t.getSlug().equalsIgnoreCase(topicSlug))
				.findFirst().orElse(null);

		List<NormalizedCase> cases = new ArrayList<>();
		for (JsonNode tc : node.get("testCases")) {
			String out = tc.path("expectedOutput").asText("");
			if (out.isBlank()) throw new IllegalArgumentException("Blank expectedOutput in " + slug);
			cases.add(new NormalizedCase(
					tc.path("inputData").asText(""),
					out,
					tc.path("sample").asBoolean(false),
					tc.path("orderIndex").asInt(0)
			));
		}
		cases.sort(Comparator.comparingInt(NormalizedCase::orderIndex));

		return new ParsedProblem(
				stableKey,
				node.path("packId").asText("beu-java-60-essential"),
				slug, subjectSlug, subject, topic,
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
				node.path("provenanceType").asText("BEU_SYLLABUS_PRACTICE"),
				node.path("provenanceLabel").asText("Original BEU 3rd Sem OOP Java (105303) syllabus practice"),
				trimToNull(textOrNull(node, "sourceName")),
				trimToNull(textOrNull(node, "sourceUrl")),
				intOrNull(node, "beuSemester"),
				trimToNull(textOrNull(node, "beuSubjectCode")),
				trimToNull(textOrNull(node, "algorithmicConcept")),
				trimToNull(joinArray(node.get("interviewPatterns"))),
				trimToNull(textOrNull(node, "companyTagStatus")),
				trimToNull(textOrNull(node, "timeComplexity")),
				trimToNull(textOrNull(node, "spaceComplexity")),
				trimToNull(textOrNull(node, "approachSummary")),
				trimToNull(joinArray(node.get("acceptedLanguages"))),
				node.has("sampleExplanations") ? node.get("sampleExplanations").toString() : null,
				node.has("edgeCases") ? node.get("edgeCases").toString() : null,
				cases
		);
	}

	private DatabaseIdentity verifyCurrentConnectionIsLocal() {
		try (Connection conn = dataSource.getConnection()) {
			DatabaseMetaData meta = conn.getMetaData();
			return SqlContentPackImportService.verifyLocalDatabaseTarget(
					meta.getURL(), meta.getDatabaseProductName(), meta.getDatabaseProductVersion(),
					conn.getCatalog(), environment.getActiveProfiles()
			);
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Could not verify target database identity; refusing BEU Java 60 import.", ex);
		}
	}

	private JsonNode loadJsonArray(String resource) {
		try (InputStream is = getClass().getResourceAsStream(resource)) {
			if (is == null) throw new IllegalStateException("BEU Java 60 pack resource not found: " + resource);
			JsonNode root = objectMapper.readTree(is);
			if (root == null || !root.isArray()) throw new IllegalStateException("Expected JSON array: " + resource);
			return root;
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Failed to read BEU Java 60 resource: " + resource, ex);
		}
	}

	private String normalize(String s) {
		if (s == null) return "";
		return MULTI_SPACE.matcher(NON_ALNUM.matcher(s.toLowerCase(Locale.ROOT)).replaceAll(" ")).replaceAll(" ").trim();
	}

	private String textOrNull(JsonNode node, String field) {
		JsonNode c = node.path(field);
		return (c.isMissingNode() || c.isNull()) ? null : c.asText(null);
	}

	private Integer intOrNull(JsonNode node, String field) {
		JsonNode c = node.path(field);
		return (c.isMissingNode() || c.isNull() || !c.isNumber()) ? null : c.asInt();
	}

	private String joinArray(JsonNode arr) {
		if (arr == null || !arr.isArray() || arr.isEmpty()) return "";
		List<String> out = new ArrayList<>();
		for (JsonNode n : arr) {
			String s = n.asText("").trim();
			if (!s.isEmpty()) out.add(s);
		}
		return String.join(",", out);
	}

	private String trimToNull(String v) {
		if (v == null) return null;
		String t = v.trim();
		return t.isEmpty() ? null : t;
	}

	private String escapeJson(String v) {
		return v.replace("\\", "\\\\").replace("\"", "\\\"");
	}
}
