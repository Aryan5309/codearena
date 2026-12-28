package com.codearena.service.sql;

import com.codearena.dto.SqlContentImportReport;
import com.codearena.dto.SqlContentImportReport.Outcome;
import com.codearena.dto.SqlContentImportReport.SqlContentImportItemResult;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallenge;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.entity.SqlTestCase;
import com.codearena.entity.Subject;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SqlChallengeRepository;
import com.codearena.repository.SqlTestCaseRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TopicRepository;
import com.codearena.service.AdminAuditService;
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
 * Repeatable, fail-closed importer for the Stage 19.4 DBMS SQL challenge content pack.
 *
 * <p>Safety guarantees:
 * <ul>
 *   <li>Never runs automatically on application startup.</li>
 *   <li>Refuses to run against TiDB Cloud, non-local hosts, or {@code prod}/{@code production} profiles.</li>
 *   <li>Imports only {@code QUERY} challenges; leaves all {@code DML} challenges skipped and unpublished.</li>
 *   <li>Never creates new subjects or topics (reuses existing {@code dbms}, {@code sql}, {@code joins}).</li>
 *   <li>Never creates duplicate challenges or test cases (matched strictly by unique slug).</li>
 *   <li>Never overwrites conflicting admin-owned edits — conflicting records are reported as
 *       {@link Outcome#CONFLICT_SKIPPED} for manual review.</li>
 *   <li>Never prints or returns database credentials, usernames, passwords, or reference SQL.</li>
 * </ul>
 */
@Service
public class SqlContentPackImportService {

	public static final String STAGE_19_4_RESOURCE = "/content/sql/dbms-sql-challenges-stage19-4.json";
	private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");

	private final DataSource dataSource;
	private final Environment environment;
	private final SubjectRepository subjectRepository;
	private final TopicRepository topicRepository;
	private final SqlChallengeRepository challengeRepository;
	private final SqlTestCaseRepository testCaseRepository;
	private final AdminAuditService adminAuditService;
	private final ObjectMapper objectMapper;
	private final TransactionTemplate requiresNewTx;
	private final SqlExpectedResultParser expectedResultParser = new SqlExpectedResultParser();

	public record DatabaseIdentity(String productName, String productVersion, String databaseName) {
	}

	public SqlContentPackImportService(
			DataSource dataSource,
			Environment environment,
			SubjectRepository subjectRepository,
			TopicRepository topicRepository,
			SqlChallengeRepository challengeRepository,
			SqlTestCaseRepository testCaseRepository,
			AdminAuditService adminAuditService,
			ObjectMapper objectMapper,
			PlatformTransactionManager transactionManager
	) {
		this.dataSource = dataSource;
		this.environment = environment;
		this.subjectRepository = subjectRepository;
		this.topicRepository = topicRepository;
		this.challengeRepository = challengeRepository;
		this.testCaseRepository = testCaseRepository;
		this.adminAuditService = adminAuditService;
		this.objectMapper = objectMapper;
		this.requiresNewTx = new TransactionTemplate(transactionManager);
		this.requiresNewTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	/**
	 * Strict safety check refusing TiDB Cloud, remote databases, and production profiles.
	 * Never returns or logs raw JDBC query parameters or credentials.
	 */
	public static DatabaseIdentity verifyLocalDatabaseTarget(
			String jdbcUrl,
			String productName,
			String productVersion,
			String catalogName,
			String[] activeProfiles
	) {
		if (activeProfiles != null) {
			for (String profile : activeProfiles) {
				if (profile != null) {
					String p = profile.trim().toLowerCase(Locale.ROOT);
					if (p.equals("prod") || p.equals("production")) {
						throw new IllegalStateException(
								"SQL content import refused: active Spring profile '" + p + "' is not a local development environment."
						);
					}
				}
			}
		}

		String safeUrl = jdbcUrl == null ? "" : jdbcUrl.trim();
		String lowerUrl = safeUrl.toLowerCase(Locale.ROOT);
		String safeProduct = productName == null ? "Unknown" : productName.trim();
		String safeVersion = productVersion == null ? "Unknown" : productVersion.trim();
		String lowerProduct = safeProduct.toLowerCase(Locale.ROOT);
		String lowerVersion = safeVersion.toLowerCase(Locale.ROOT);

		if (lowerUrl.contains("tidb") || lowerProduct.contains("tidb") || lowerVersion.contains("tidb")) {
			throw new IllegalStateException(
					"SQL content import refused: target database appears to be TiDB (" + safeProduct + " " + safeVersion + ")."
			);
		}

		boolean isLocalH2 = lowerUrl.startsWith("jdbc:h2:mem:") || lowerUrl.startsWith("jdbc:h2:file:");
		boolean isLocalMysql = lowerUrl.startsWith("jdbc:mysql://localhost:")
				|| lowerUrl.startsWith("jdbc:mysql://localhost/")
				|| lowerUrl.startsWith("jdbc:mysql://127.0.0.1:")
				|| lowerUrl.startsWith("jdbc:mysql://127.0.0.1/")
				|| lowerUrl.startsWith("jdbc:mysql://[::1]:")
				|| lowerUrl.startsWith("jdbc:mysql://[::1]/")
				|| lowerUrl.startsWith("jdbc:mariadb://localhost:")
				|| lowerUrl.startsWith("jdbc:mariadb://localhost/")
				|| lowerUrl.startsWith("jdbc:mariadb://127.0.0.1:")
				|| lowerUrl.startsWith("jdbc:mariadb://127.0.0.1/");

		if (!isLocalH2 && !isLocalMysql) {
			throw new IllegalStateException(
					"SQL content import refused: target JDBC endpoint is not a verified local development database."
			);
		}

		String safeDbName = (catalogName != null && !catalogName.isBlank())
				? catalogName.trim()
				: extractDatabaseNameFallback(safeUrl);
		return new DatabaseIdentity(safeProduct, safeVersion, safeDbName);
	}

	public SqlContentImportReport importStage194ContentPack(String adminEmail) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		DatabaseIdentity db = verifyCurrentConnectionIsLocal();

		JsonNode pack = loadPack();
		String packId = pack.path("packId").asText("dbms-sql-stage19-4");
		JsonNode challengesNode = pack.get("challenges");
		if (challengesNode == null || !challengesNode.isArray()) {
			throw new IllegalStateException("Content pack is missing the 'challenges' array.");
		}

		Subject dbms = subjectRepository.findBySlugIgnoreCase("dbms")
				.orElseThrow(() -> new ResourceNotFoundException(
						"Existing subject 'dbms' not found. Refusing to create subjects during import."
				));

		int createdCount = 0;
		int createdTestCasesCount = 0;
		int alreadyIdenticalCount = 0;
		int conflictSkippedCount = 0;
		int skippedDmlCount = 0;
		List<SqlContentImportItemResult> items = new ArrayList<>();

		for (JsonNode node : challengesNode) {
			String slug = node.path("slug").asText("").trim().toLowerCase(Locale.ROOT);
			if (!SLUG_PATTERN.matcher(slug).matches() || slug.length() < 2 || slug.length() > 120) {
				throw new IllegalArgumentException("Invalid challenge slug in content pack: " + slug);
			}

			SqlChallengeMode mode = SqlChallengeMode.valueOf(node.path("challengeMode").asText("QUERY").toUpperCase(Locale.ROOT));
			if (mode == SqlChallengeMode.DML) {
				skippedDmlCount++;
				items.add(new SqlContentImportItemResult(
						slug,
						null,
						Outcome.SKIPPED_DML_PREP_ONLY,
						"DML challenge skipped; DML execution and publishing remain disabled."
				));
				continue;
			}

			ImportSingleResult single = requiresNewTx.execute(status -> processQueryChallenge(dbms, slug, node));
			if (single == null) {
				throw new IllegalStateException("Transaction returned null while importing challenge: " + slug);
			}
			items.add(single.item());
			createdTestCasesCount += single.createdTestCases();
			switch (single.item().outcome()) {
				case CREATED -> createdCount++;
				case ALREADY_IDENTICAL -> alreadyIdenticalCount++;
				case CONFLICT_SKIPPED -> conflictSkippedCount++;
				case SKIPPED_DML_PREP_ONLY -> skippedDmlCount++;
			}
		}

		String metadata = "{\"packId\":\"" + packId
				+ "\",\"created\":" + createdCount
				+ ",\"createdTestCases\":" + createdTestCasesCount
				+ ",\"alreadyIdentical\":" + alreadyIdenticalCount
				+ ",\"conflictSkipped\":" + conflictSkippedCount
				+ ",\"skippedDml\":" + skippedDmlCount
				+ ",\"database\":\"" + escapeJson(db.databaseName()) + "\"}";
		adminAuditService.recordAction(admin, "SQL_CONTENT_PACK_IMPORTED", "SQL_CONTENT_PACK", null, metadata);

		return new SqlContentImportReport(
				db.productName(),
				db.productVersion(),
				db.databaseName(),
				packId,
				challengesNode.size(),
				createdCount,
				createdTestCasesCount,
				alreadyIdenticalCount,
				conflictSkippedCount,
				skippedDmlCount,
				List.copyOf(items)
		);
	}

	private record ImportSingleResult(SqlContentImportItemResult item, int createdTestCases) {
	}

	private ImportSingleResult processQueryChallenge(Subject dbms, String slug, JsonNode node) {
		String topicSlug = trimToNull(node.path("topicSlug").asText(null));
		Topic topic = null;
		if (topicSlug != null) {
			topic = topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(dbms.getId()).stream()
					.filter(t -> t.getSlug() != null && t.getSlug().equalsIgnoreCase(topicSlug))
					.findFirst()
					.orElseThrow(() -> new ResourceNotFoundException(
							"Existing topic '" + topicSlug + "' under subject 'dbms' not found. Refusing to create topics."
					));
		}

		Difficulty difficulty = Difficulty.valueOf(node.path("difficulty").asText().toUpperCase(Locale.ROOT));
		String title = node.path("title").asText().trim();
		String statement = node.path("statement").asText().trim();
		String schemaSql = node.path("schemaSql").asText().trim();
		String schemaSummaryJson = trimToNull(node.path("schemaSummaryJson").isNull() ? null : node.path("schemaSummaryJson").asText(null));
		String starterQuery = trimToNull(node.path("starterQuery").isNull() ? null : node.path("starterQuery").asText(null));
		String explanation = trimToNull(node.path("explanation").isNull() ? null : node.path("explanation").asText(null));
		boolean orderSensitive = node.path("orderSensitive").asBoolean(false);
		boolean caseSensitiveColumns = node.path("caseSensitiveColumns").asBoolean(false);
		int maxExecutionMs = node.path("maxExecutionMs").asInt(2000);
		int maxRows = node.path("maxRows").asInt(500);
		int xpReward = node.path("xpReward").asInt(15);
		int displayOrder = node.path("displayOrder").asInt(0);
		boolean published = node.path("published").asBoolean(false);

		if (maxExecutionMs < 100 || maxExecutionMs > 2000) {
			throw new IllegalArgumentException("Challenge '" + slug + "' maxExecutionMs out of approved bounds (100-2000).");
		}
		if (maxRows < 1 || maxRows > 500) {
			throw new IllegalArgumentException("Challenge '" + slug + "' maxRows out of approved bounds (1-500).");
		}
		if (xpReward < 0 || xpReward > 1000) {
			throw new IllegalArgumentException("Challenge '" + slug + "' xpReward out of approved bounds (0-1000).");
		}
		if (schemaSummaryJson != null) {
			try {
				JsonNode summary = objectMapper.readTree(schemaSummaryJson);
				if (summary == null || !summary.isObject()) {
					throw new IllegalArgumentException("schemaSummaryJson must be a JSON object for " + slug);
				}
			} catch (IllegalArgumentException ex) {
				throw ex;
			} catch (Exception ex) {
				throw new IllegalArgumentException("Invalid schemaSummaryJson for " + slug, ex);
			}
		}

		List<NormalizedTestCase> expectedCases = parseAndValidateTestCases(slug, node.get("testCases"));

		Optional<SqlChallenge> existingOpt = challengeRepository.findBySlugIgnoreCase(slug);
		if (existingOpt.isPresent()) {
			SqlChallenge existing = existingOpt.get();
			List<SqlTestCase> existingCases = testCaseRepository.findByChallengeIdOrderByOrderIndexAscIdAsc(existing.getId());
			List<String> diffs = findConflicts(
					existing,
					existingCases,
					dbms,
					topic,
					title,
					difficulty,
					statement,
					schemaSql,
					schemaSummaryJson,
					starterQuery,
					explanation,
					orderSensitive,
					caseSensitiveColumns,
					maxExecutionMs,
					maxRows,
					xpReward,
					displayOrder,
					published,
					expectedCases
			);
			if (diffs.isEmpty()) {
				return new ImportSingleResult(
						new SqlContentImportItemResult(
								slug,
								existing.getId(),
								Outcome.ALREADY_IDENTICAL,
								"Challenge and " + existingCases.size() + " test case(s) match content pack."
						),
						0
				);
			}
			return new ImportSingleResult(
					new SqlContentImportItemResult(
							slug,
							existing.getId(),
							Outcome.CONFLICT_SKIPPED,
							"Preserved existing record; differences in: " + String.join(", ", diffs)
					),
					0
			);
		}

		SqlChallenge challenge = new SqlChallenge();
		challenge.setSubject(dbms);
		challenge.setTopic(topic);
		challenge.setSlug(slug);
		challenge.setTitle(title);
		challenge.setDifficulty(difficulty);
		challenge.setStatement(statement);
		challenge.setChallengeMode(SqlChallengeMode.QUERY);
		challenge.setSchemaSql(schemaSql);
		challenge.setSchemaSummaryJson(schemaSummaryJson);
		challenge.setStarterQuery(starterQuery);
		challenge.setExplanation(explanation);
		challenge.setOrderSensitive(orderSensitive);
		challenge.setCaseSensitiveColumns(caseSensitiveColumns);
		challenge.setMaxExecutionMs(maxExecutionMs);
		challenge.setMaxRows(maxRows);
		challenge.setXpReward(xpReward);
		challenge.setDisplayOrder(displayOrder);
		challenge.setPublished(published);
		challenge.setUpdatedAt(Instant.now());

		SqlChallenge saved = challengeRepository.save(challenge);
		for (NormalizedTestCase tc : expectedCases) {
			SqlTestCase entity = new SqlTestCase();
			entity.setChallenge(saved);
			entity.setName(tc.name());
			entity.setSeedSql(tc.seedSql());
			entity.setVerificationQuery(tc.verificationQuery());
			entity.setExpectedResultJson(tc.expectedResultJson());
			entity.setSample(tc.sample());
			entity.setOrderIndex(tc.orderIndex());
			testCaseRepository.save(entity);
		}

		return new ImportSingleResult(
				new SqlContentImportItemResult(
						slug,
						saved.getId(),
						Outcome.CREATED,
						"Created QUERY challenge with " + expectedCases.size() + " test case(s)."
				),
				expectedCases.size()
		);
	}

	private record NormalizedTestCase(
			String name,
			String seedSql,
			String verificationQuery,
			String expectedResultJson,
			boolean sample,
			int orderIndex
	) {
	}

	private List<NormalizedTestCase> parseAndValidateTestCases(String slug, JsonNode tcArray) {
		if (tcArray == null || !tcArray.isArray() || tcArray.isEmpty()) {
			throw new IllegalArgumentException("Challenge '" + slug + "' must define at least one test case.");
		}
		List<NormalizedTestCase> result = new ArrayList<>(tcArray.size());
		boolean hasSample = false;
		for (JsonNode tc : tcArray) {
			String name = trimToNull(tc.path("name").isNull() ? null : tc.path("name").asText(null));
			String seedSql = tc.path("seedSql").asText("").trim();
			String verificationQuery = trimToNull(
					tc.path("verificationQuery").isNull() ? null : tc.path("verificationQuery").asText(null)
			);
			String expectedJson = tc.path("expectedResultJson").asText("").trim();
			boolean sample = tc.path("sample").asBoolean(false);
			int orderIndex = tc.path("orderIndex").asInt(0);

			if (seedSql.isEmpty()) {
				throw new IllegalArgumentException("Challenge '" + slug + "' has a test case with blank seedSql.");
			}
			expectedResultParser.parse(expectedJson);
			if (sample) {
				hasSample = true;
			}
			result.add(new NormalizedTestCase(name, seedSql, verificationQuery, expectedJson, sample, orderIndex));
		}
		if (!hasSample) {
			throw new IllegalArgumentException("Challenge '" + slug + "' must include at least one sample test case.");
		}
		result.sort(Comparator.comparingInt(NormalizedTestCase::orderIndex).thenComparing(t -> t.name() == null ? "" : t.name()));
		return result;
	}

	private List<String> findConflicts(
			SqlChallenge existing,
			List<SqlTestCase> existingCases,
			Subject expectedSubject,
			Topic expectedTopic,
			String title,
			Difficulty difficulty,
			String statement,
			String schemaSql,
			String schemaSummaryJson,
			String starterQuery,
			String explanation,
			boolean orderSensitive,
			boolean caseSensitiveColumns,
			int maxExecutionMs,
			int maxRows,
			int xpReward,
			int displayOrder,
			boolean published,
			List<NormalizedTestCase> expectedCases
	) {
		List<String> diffs = new ArrayList<>();
		Long existingTopicId = existing.getTopic() != null ? existing.getTopic().getId() : null;
		Long expectedTopicId = expectedTopic != null ? expectedTopic.getId() : null;

		if (!Objects.equals(existing.getSubject().getId(), expectedSubject.getId())) diffs.add("subject");
		if (!Objects.equals(existingTopicId, expectedTopicId)) diffs.add("topic");
		if (!Objects.equals(existing.getTitle(), title)) diffs.add("title");
		if (!Objects.equals(existing.getDifficulty(), difficulty)) diffs.add("difficulty");
		if (!Objects.equals(existing.getStatement(), statement)) diffs.add("statement");
		if (!Objects.equals(existing.getChallengeMode(), SqlChallengeMode.QUERY)) diffs.add("challengeMode");
		if (!Objects.equals(existing.getSchemaSql(), schemaSql)) diffs.add("schemaSql");
		if (!Objects.equals(existing.getSchemaSummaryJson(), schemaSummaryJson)) diffs.add("schemaSummaryJson");
		if (!Objects.equals(existing.getStarterQuery(), starterQuery)) diffs.add("starterQuery");
		if (!Objects.equals(existing.getExplanation(), explanation)) diffs.add("explanation");
		if (!Objects.equals(Boolean.TRUE.equals(existing.getOrderSensitive()), orderSensitive)) diffs.add("orderSensitive");
		if (!Objects.equals(Boolean.TRUE.equals(existing.getCaseSensitiveColumns()), caseSensitiveColumns)) diffs.add("caseSensitiveColumns");
		if (!Objects.equals(existing.getMaxExecutionMs(), maxExecutionMs)) diffs.add("maxExecutionMs");
		if (!Objects.equals(existing.getMaxRows(), maxRows)) diffs.add("maxRows");
		if (!Objects.equals(existing.getXpReward(), xpReward)) diffs.add("xpReward");
		if (!Objects.equals(existing.getDisplayOrder(), displayOrder)) diffs.add("displayOrder");
		if (!Objects.equals(Boolean.TRUE.equals(existing.getPublished()), published)) diffs.add("published");

		if (existingCases.size() != expectedCases.size()) {
			diffs.add("testCasesCount");
		} else {
			List<NormalizedTestCase> existingNormalized = existingCases.stream()
					.map(tc -> new NormalizedTestCase(
							trimToNull(tc.getName()),
							tc.getSeedSql().trim(),
							trimToNull(tc.getVerificationQuery()),
							tc.getExpectedResultJson().trim(),
							Boolean.TRUE.equals(tc.getSample()),
							tc.getOrderIndex() != null ? tc.getOrderIndex() : 0
					))
					.sorted(Comparator.comparingInt(NormalizedTestCase::orderIndex).thenComparing(t -> t.name() == null ? "" : t.name()))
					.toList();

			for (int i = 0; i < expectedCases.size(); i++) {
				if (!existingNormalized.get(i).equals(expectedCases.get(i))) {
					diffs.add("testCase[" + expectedCases.get(i).orderIndex() + "]");
				}
			}
		}
		return diffs;
	}

	private DatabaseIdentity verifyCurrentConnectionIsLocal() {
		try (Connection conn = dataSource.getConnection()) {
			DatabaseMetaData meta = conn.getMetaData();
			return verifyLocalDatabaseTarget(
					meta.getURL(),
					meta.getDatabaseProductName(),
					meta.getDatabaseProductVersion(),
					conn.getCatalog(),
					environment.getActiveProfiles()
			);
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Could not verify target database identity; refusing to import SQL content.", ex);
		}
	}

	private JsonNode loadPack() {
		try (InputStream is = getClass().getResourceAsStream(STAGE_19_4_RESOURCE)) {
			if (is == null) {
				throw new IllegalStateException("Content pack resource not found: " + STAGE_19_4_RESOURCE);
			}
			return objectMapper.readTree(is);
		} catch (IllegalStateException ex) {
			throw ex;
		} catch (Exception ex) {
			throw new IllegalStateException("Failed to read Stage 19.4 SQL content pack JSON.", ex);
		}
	}

	private static String extractDatabaseNameFallback(String jdbcUrl) {
		int qIdx = jdbcUrl.indexOf('?');
		String withoutQuery = qIdx >= 0 ? jdbcUrl.substring(0, qIdx) : jdbcUrl;
		int semiIdx = withoutQuery.indexOf(';');
		String clean = semiIdx >= 0 ? withoutQuery.substring(0, semiIdx) : withoutQuery;
		int slash = clean.lastIndexOf('/');
		if (slash >= 0 && slash + 1 < clean.length()) {
			return clean.substring(slash + 1);
		}
		int colon = clean.lastIndexOf(':');
		if (colon >= 0 && colon + 1 < clean.length()) {
			return clean.substring(colon + 1);
		}
		return "unknown";
	}

	private String trimToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private String escapeJson(String value) {
		StringBuilder sb = new StringBuilder(value.length());
		for (int i = 0; i < value.length(); i++) {
			char ch = value.charAt(i);
			switch (ch) {
				case '\\' -> sb.append("\\\\");
				case '"' -> sb.append("\\\"");
				case '\n' -> sb.append("\\n");
				case '\r' -> sb.append("\\r");
				case '\t' -> sb.append("\\t");
				case '\b' -> sb.append("\\b");
				case '\f' -> sb.append("\\f");
				default -> {
					if (ch < 0x20) {
						sb.append(String.format("\\u%04x", (int) ch));
					} else {
						sb.append(ch);
					}
				}
			}
		}
		return sb.toString();
	}
}
