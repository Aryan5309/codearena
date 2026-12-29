package com.codearena.service;

import com.codearena.dto.ProblemBankImportReport;
import com.codearena.dto.ProblemBankImportReport.Outcome;
import com.codearena.dto.ProblemBankImportReport.ProblemBankImportItemResult;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.TestCase;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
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
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Repeatable, fail-closed importer for the Stage 20 Coding Problem Bank (150 problems across 11 subjects).
 *
 * <p>Safety guarantees:
 * <ul>
 *   <li>Never runs automatically on application startup.</li>
 *   <li>Reuses {@link SqlContentPackImportService#verifyLocalDatabaseTarget} to refuse TiDB Cloud,
 *       remote hosts, and {@code prod}/{@code production} profiles.</li>
 *   <li>Never creates new subjects or topics (attaches existing matching topic when present).</li>
 *   <li>Never duplicates problems or test cases (matched strictly by unique slug).</li>
 *   <li>Never overwrites conflicting admin edits ({@link Outcome#CONFLICT_SKIPPED}).</li>
 *   <li>Never persists or exposes reference solutions inside student-facing tables.</li>
 * </ul>
 */
@Service
public class Stage20ProblemBankImportService {

	public static final List<String> PACK_RESOURCES = List.of(
			"/content/problems/c-problems.json",
			"/content/problems/cpp-problems.json",
			"/content/problems/java-problems.json",
			"/content/problems/dsa-problems.json",
			"/content/problems/python-problems.json",
			"/content/problems/javascript-problems.json",
			"/content/problems/html-problems.json",
			"/content/problems/css-problems.json",
			"/content/problems/dbms-problems.json",
			"/content/problems/os-problems.json",
			"/content/problems/computer-networks-problems.json"
	);

	private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");

	private final DataSource dataSource;
	private final Environment environment;
	private final SubjectRepository subjectRepository;
	private final TopicRepository topicRepository;
	private final ProblemRepository problemRepository;
	private final TestCaseRepository testCaseRepository;
	private final AdminAuditService adminAuditService;
	private final ObjectMapper objectMapper;
	private final TransactionTemplate requiresNewTx;
	private ProblemHintImportSupport hintImportSupport;

	@org.springframework.beans.factory.annotation.Autowired(required = false)
	public void setHintImportSupport(ProblemHintImportSupport hintImportSupport) {
		this.hintImportSupport = hintImportSupport;
	}

	public Stage20ProblemBankImportService(
			DataSource dataSource,
			Environment environment,
			SubjectRepository subjectRepository,
			TopicRepository topicRepository,
			ProblemRepository problemRepository,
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
		this.testCaseRepository = testCaseRepository;
		this.adminAuditService = adminAuditService;
		this.objectMapper = objectMapper;
		this.requiresNewTx = new TransactionTemplate(transactionManager);
		this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public ProblemBankImportReport importStage20Bank(String adminEmail) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		DatabaseIdentity db = verifyCurrentConnectionIsLocal();

		int totalInBank = 0;
		int createdCount = 0;
		int createdTestCasesCount = 0;
		int alreadyIdenticalCount = 0;
		int conflictSkippedCount = 0;
		List<ProblemBankImportItemResult> items = new ArrayList<>();

		for (String resource : PACK_RESOURCES) {
			JsonNode array = loadJsonArray(resource);
			for (JsonNode node : array) {
				totalInBank++;
				SingleResult single = requiresNewTx.execute(status -> processProblem(node));
				if (single == null) {
					throw new IllegalStateException("Transaction returned null while importing from " + resource);
				}
				items.add(single.item());
				createdTestCasesCount += single.createdTestCases();
				switch (single.item().outcome()) {
					case CREATED -> createdCount++;
					case ALREADY_IDENTICAL -> alreadyIdenticalCount++;
					case CONFLICT_SKIPPED -> conflictSkippedCount++;
				}
			}
		}

		String metadata = "{\"bank\":\"stage20\",\"total\":" + totalInBank
				+ ",\"created\":" + createdCount
				+ ",\"createdTestCases\":" + createdTestCasesCount
				+ ",\"alreadyIdentical\":" + alreadyIdenticalCount
				+ ",\"conflictSkipped\":" + conflictSkippedCount
				+ ",\"database\":\"" + escapeJson(db.databaseName()) + "\"}";
		adminAuditService.recordAction(admin, "PROBLEM_BANK_IMPORTED", "PROBLEM_BANK", null, metadata);

		return new ProblemBankImportReport(
				db.productName(),
				db.productVersion(),
				db.databaseName(),
				totalInBank,
				createdCount,
				createdTestCasesCount,
				alreadyIdenticalCount,
				conflictSkippedCount,
				List.copyOf(items)
		);
	}

	private record SingleResult(ProblemBankImportItemResult item, int createdTestCases) {
	}

	private record NormalizedCase(String inputData, String expectedOutput, boolean sample, int orderIndex) {
	}

	private SingleResult processProblem(JsonNode node) {
		String slug = node.path("slug").asText("").trim().toLowerCase(Locale.ROOT);
		if (!SLUG_PATTERN.matcher(slug).matches() || slug.length() < 2 || slug.length() > 120) {
			throw new IllegalArgumentException("Invalid problem slug in Stage 20 bank: " + slug);
		}
		String subjectSlug = node.path("subjectSlug").asText("").trim().toLowerCase(Locale.ROOT);
		Subject subject = subjectRepository.findBySlugIgnoreCase(subjectSlug)
				.orElseThrow(() -> new ResourceNotFoundException(
						"Existing subject '" + subjectSlug + "' not found for problem '" + slug + "'."
				));

		String topicSlug = trimToNull(node.path("topicSlug").isNull() ? null : node.path("topicSlug").asText(null));
		Topic topic = null;
		if (topicSlug != null) {
			topic = topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(subject.getId()).stream()
					.filter(t -> t.getSlug() != null && t.getSlug().equalsIgnoreCase(topicSlug))
					.findFirst()
					.orElse(null);
		}

		String title = node.path("title").asText().trim();
		Difficulty difficulty = Difficulty.valueOf(node.path("difficulty").asText().toUpperCase(Locale.ROOT));
		String statement = node.path("statement").asText().trim();
		String constraintsText = trimToNull(node.path("constraintsText").isNull() ? null : node.path("constraintsText").asText(null));
		String inputFormat = trimToNull(node.path("inputFormat").isNull() ? null : node.path("inputFormat").asText(null));
		String outputFormat = trimToNull(node.path("outputFormat").isNull() ? null : node.path("outputFormat").asText(null));
		String sampleInput = trimToNull(node.path("sampleInput").isNull() ? null : node.path("sampleInput").asText(null));
		String sampleOutput = trimToNull(node.path("sampleOutput").isNull() ? null : node.path("sampleOutput").asText(null));
		String explanation = trimToNull(node.path("explanation").isNull() ? null : node.path("explanation").asText(null));
		int xpReward = node.path("xpReward").asInt(10);
		int displayOrder = node.path("displayOrder").asInt(0);
		boolean published = node.path("published").asBoolean(true);

		List<NormalizedCase> expectedCases = parseCases(slug, node.get("testCases"));

		Optional<Problem> existingOpt = problemRepository.findBySlugIgnoreCase(slug);
		if (existingOpt.isPresent()) {
			Problem existing = existingOpt.get();
			List<TestCase> existingCases = testCaseRepository.findByProblemIdOrderByOrderIndexAsc(existing.getId());
			List<String> diffs = findConflicts(
					existing, existingCases, subject, topic, title, difficulty, statement,
					constraintsText, inputFormat, outputFormat, sampleInput, sampleOutput,
					explanation, xpReward, displayOrder, published, expectedCases
			);
			if (diffs.isEmpty()) {
				return new SingleResult(
						new ProblemBankImportItemResult(
								slug, subjectSlug, existing.getId(), Outcome.ALREADY_IDENTICAL,
								"Problem and " + existingCases.size() + " test case(s) match Stage 20 bank."
						), 0
				);
			}
			return new SingleResult(
					new ProblemBankImportItemResult(
							slug, subjectSlug, existing.getId(), Outcome.CONFLICT_SKIPPED,
							"Preserved existing problem; differences in: " + String.join(", ", diffs)
					), 0
			);
		}

		Problem problem = new Problem();
		problem.setSubject(subject);
		problem.setTopic(topic);
		problem.setSlug(slug);
		problem.setTitle(title);
		problem.setDifficulty(difficulty);
		problem.setStatement(statement);
		problem.setConstraintsText(constraintsText);
		problem.setInputFormat(inputFormat);
		problem.setOutputFormat(outputFormat);
		problem.setSampleInput(sampleInput);
		problem.setSampleOutput(sampleOutput);
		problem.setExplanation(explanation);
		problem.setXpReward(xpReward);
		problem.setDisplayOrder(displayOrder);
		problem.setPublished(published);
		problem.setUpdatedAt(Instant.now());

		Problem saved = problemRepository.save(problem);
		for (NormalizedCase tc : expectedCases) {
			TestCase entity = new TestCase();
			entity.setProblem(saved);
			entity.setInputData(tc.inputData());
			entity.setExpectedOutput(tc.expectedOutput());
			entity.setSample(tc.sample());
			entity.setOrderIndex(tc.orderIndex());
			testCaseRepository.save(entity);
		}
		if (hintImportSupport != null) {
			hintImportSupport.seedMissingHints(saved, node.get("hints"));
		}

		return new SingleResult(
				new ProblemBankImportItemResult(
						slug, subjectSlug, saved.getId(), Outcome.CREATED,
						"Created problem with " + expectedCases.size() + " test case(s)."
				), expectedCases.size()
		);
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

	private List<String> findConflicts(
			Problem existing,
			List<TestCase> existingCases,
			Subject expectedSubject,
			Topic expectedTopic,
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
			List<NormalizedCase> expectedCases
	) {
		List<String> diffs = new ArrayList<>();
		Long existingTopicId = existing.getTopic() != null ? existing.getTopic().getId() : null;
		Long expectedTopicId = expectedTopic != null ? expectedTopic.getId() : null;
		if (!Objects.equals(existing.getSubject().getId(), expectedSubject.getId())) diffs.add("subject");
		if (!Objects.equals(existingTopicId, expectedTopicId)) diffs.add("topic");
		if (!Objects.equals(existing.getTitle(), title)) diffs.add("title");
		if (!Objects.equals(existing.getDifficulty(), difficulty)) diffs.add("difficulty");
		if (!Objects.equals(existing.getStatement(), statement)) diffs.add("statement");
		if (!Objects.equals(existing.getConstraintsText(), constraintsText)) diffs.add("constraintsText");
		if (!Objects.equals(existing.getInputFormat(), inputFormat)) diffs.add("inputFormat");
		if (!Objects.equals(existing.getOutputFormat(), outputFormat)) diffs.add("outputFormat");
		if (!Objects.equals(existing.getSampleInput(), sampleInput)) diffs.add("sampleInput");
		if (!Objects.equals(existing.getSampleOutput(), sampleOutput)) diffs.add("sampleOutput");
		if (!Objects.equals(existing.getExplanation(), explanation)) diffs.add("explanation");
		if (!Objects.equals(existing.getXpReward(), xpReward)) diffs.add("xpReward");
		if (!Objects.equals(existing.getDisplayOrder(), displayOrder)) diffs.add("displayOrder");
		if (!Objects.equals(Boolean.TRUE.equals(existing.getPublished()), published)) diffs.add("published");

		if (existingCases.size() != expectedCases.size()) {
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
			for (int i = 0; i < expectedCases.size(); i++) {
				if (!cur.get(i).equals(expectedCases.get(i))) {
					diffs.add("testCase[" + expectedCases.get(i).orderIndex() + "]");
				}
			}
		}
		return diffs;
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
			throw new IllegalStateException("Could not verify target database identity; refusing Stage 20 import.", ex);
		}
	}

	private JsonNode loadJsonArray(String resource) {
		try (InputStream is = getClass().getResourceAsStream(resource)) {
			if (is == null) {
				throw new IllegalStateException("Stage 20 pack resource not found: " + resource);
			}
			JsonNode root = objectMapper.readTree(is);
			if (root == null || !root.isArray()) {
				throw new IllegalStateException("Stage 20 pack resource must be a JSON array: " + resource);
			}
			return root;
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Failed to read Stage 20 pack resource: " + resource, ex);
		}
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
