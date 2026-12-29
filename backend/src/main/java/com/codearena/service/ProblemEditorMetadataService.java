package com.codearena.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Service;

/**
 * Read-only classpath loader providing beginner-friendly, non-secret editor metadata
 * (starter templates, explicit problem type, entry point, required class, safe CSS preview HTML,
 * and starter code explanations).
 *
 * <p><strong>Security invariant:</strong> Strictly discards {@code referenceSolution},
 * {@code referenceSolutions}, {@code testCases}, and any hidden data when reading pack JSONs.
 */
@Service
public class ProblemEditorMetadataService {

	private static final Logger log = LoggerFactory.getLogger(ProblemEditorMetadataService.class);
	private static final String TEMPLATE_VERSION = "2026.1";

	private static final String[] PACK_PATTERNS = {
			"classpath*:content/problems/*-problems.json",
			"classpath*:content/problems/stage21/*-problems-s21.json",
			"classpath*:content/problems/beu_java60/*.json"
	};
	private static final String OVERRIDES_RESOURCE = "classpath:content/editor/problem-editor-overrides.json";

	public record EditorMetadata(
			String problemType,
			String executionMode,
			String defaultLanguage,
			List<String> acceptedLanguages,
			String entryPoint,
			String requiredClass,
			String requiredMethod,
			String inputMode,
			String outputMode,
			Map<String, String> starterTemplates,
			List<String> starterExplanation,
			String previewHtml,
			String templateVersion
	) {
		public static final EditorMetadata EMPTY = new EditorMetadata(
				null, null, null, List.of(), null, null, null, null, null,
				Map.of(), List.of(), null, null
		);
	}

	private final Map<String, EditorMetadata> bySlug;

	public ProblemEditorMetadataService() {
		this(new ObjectMapper());
	}

	public ProblemEditorMetadataService(ObjectMapper objectMapper) {
		ObjectMapper mapper = objectMapper != null ? objectMapper : new ObjectMapper();
		this.bySlug = loadAll(mapper);
		log.info("Loaded editor metadata for {} problem slugs (reference solutions discarded).", bySlug.size());
	}

	public EditorMetadata resolve(String slug, String subjectSlug, String dbChallengeType, List<String> dbAcceptedLanguages) {
		String normalizedSlug = slug != null ? slug.trim().toLowerCase(Locale.ROOT) : "";
		String normalizedSubject = subjectSlug != null ? subjectSlug.trim().toLowerCase(Locale.ROOT) : "";

		EditorMetadata loaded = bySlug.get(normalizedSlug);
		String challengeType = firstNonBlank(
				dbChallengeType,
				loaded != null ? loaded.problemType() : null,
				isFrontendSubject(normalizedSubject) ? "PRACTICAL_FRONTEND" : null
		);
		boolean isPractical = isFrontendSubject(normalizedSubject)
				|| "PRACTICAL_FRONTEND".equalsIgnoreCase(challengeType);

		String problemType = loaded != null && loaded.problemType() != null
				? loaded.problemType()
				: (isPractical ? "PRACTICAL_FRONTEND" : "STANDARD_IO");
		String executionMode = loaded != null && loaded.executionMode() != null
				? loaded.executionMode()
				: (isPractical ? "PRACTICAL_CHECKLIST" : "STDIN_STDOUT");

		String defaultLanguage = firstNonBlank(
				loaded != null ? loaded.defaultLanguage() : null,
				firstOrNull(dbAcceptedLanguages),
				defaultLanguageForSubject(normalizedSubject)
		);

		List<String> acceptedLanguages;
		if (dbAcceptedLanguages != null && !dbAcceptedLanguages.isEmpty()) {
			acceptedLanguages = List.copyOf(dbAcceptedLanguages);
		} else if (loaded != null && !loaded.acceptedLanguages().isEmpty()) {
			acceptedLanguages = loaded.acceptedLanguages();
		} else if (isPractical) {
			acceptedLanguages = List.of("css".equals(normalizedSubject) ? "css" : "html");
		} else {
			acceptedLanguages = List.of();
		}

		String entryPoint = loaded != null && loaded.entryPoint() != null
				? loaded.entryPoint()
				: defaultEntryPoint(defaultLanguage, isPractical);
		String inputMode = loaded != null && loaded.inputMode() != null
				? loaded.inputMode()
				: (isPractical ? "EDITOR_SOURCE" : "STDIN");
		String outputMode = loaded != null && loaded.outputMode() != null
				? loaded.outputMode()
				: (isPractical ? "PREVIEW_AND_CHECKLIST" : "STDOUT");

		return new EditorMetadata(
				problemType,
				executionMode,
				defaultLanguage,
				acceptedLanguages,
				entryPoint,
				loaded != null ? loaded.requiredClass() : null,
				loaded != null ? loaded.requiredMethod() : null,
				inputMode,
				outputMode,
				loaded != null ? loaded.starterTemplates() : Map.of(),
				loaded != null ? loaded.starterExplanation() : List.of(),
				loaded != null ? loaded.previewHtml() : null,
				loaded != null && loaded.templateVersion() != null ? loaded.templateVersion() : TEMPLATE_VERSION
		);
	}

	private Map<String, EditorMetadata> loadAll(ObjectMapper mapper) {
		Map<String, MutableMeta> map = new LinkedHashMap<>();
		PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();

		// 1. Load safe non-secret starter metadata from Stage 20 / Stage 21 packs
		for (String pattern : PACK_PATTERNS) {
			try {
				Resource[] resources = resolver.getResources(pattern);
				for (Resource resource : resources) {
					readPackResource(mapper, resource, map);
				}
			} catch (Exception ex) {
				log.warn("Could not scan problem pack pattern {}: {}", pattern, ex.getMessage());
			}
		}

		// 2. Apply explicit reviewed overrides (e.g., Java OOP scaffolds, CSS previewHtml)
		try {
			Resource overrides = resolver.getResource(OVERRIDES_RESOURCE);
			if (overrides.exists()) {
				readOverridesResource(mapper, overrides, map);
			}
		} catch (Exception ex) {
			log.warn("Could not load editor overrides from {}: {}", OVERRIDES_RESOURCE, ex.getMessage());
		}

		Map<String, EditorMetadata> result = new LinkedHashMap<>();
		for (Map.Entry<String, MutableMeta> entry : map.entrySet()) {
			result.put(entry.getKey(), entry.getValue().toImmutable());
		}
		return Collections.unmodifiableMap(result);
	}

	private void readPackResource(ObjectMapper mapper, Resource resource, Map<String, MutableMeta> map) {
		try (InputStream is = resource.getInputStream()) {
			JsonNode root = mapper.readTree(is);
			JsonNode items = root != null && root.has("problems") ? root.get("problems") : root;
			if (items == null || !items.isArray()) {
				return;
			}
			for (JsonNode node : items) {
				String slug = readText(node, "slug");
				if (slug == null) {
					continue;
				}
				String key = slug.toLowerCase(Locale.ROOT);
				MutableMeta meta = map.computeIfAbsent(key, k -> new MutableMeta());
				String challengeType = readText(node, "challengeType");
				if ("PRACTICAL_FRONTEND".equalsIgnoreCase(challengeType)) {
					meta.problemType = "PRACTICAL_FRONTEND";
					meta.executionMode = "PRACTICAL_CHECKLIST";
					meta.inputMode = "EDITOR_SOURCE";
					meta.outputMode = "PREVIEW_AND_CHECKLIST";
				} else if (meta.problemType == null) {
					meta.problemType = "STANDARD_IO";
					meta.executionMode = "STDIN_STDOUT";
					meta.inputMode = "STDIN";
					meta.outputMode = "STDOUT";
				}

				String refLang = normalizeLang(readText(node, "referenceLanguage"));
				if (refLang != null) {
					meta.defaultLanguage = refLang;
				}
				List<String> accepted = readStringList(node.get("acceptedLanguages"), true);
				if (!accepted.isEmpty()) {
					meta.acceptedLanguages = accepted;
				}
				// Explicitly copy ONLY starterTemplates — NEVER referenceSolution / referenceSolutions / testCases.
				Map<String, String> starters = readStringMap(node.get("starterTemplates"));
				if (!starters.isEmpty()) {
					meta.starterTemplates.putAll(starters);
				}
			}
		} catch (Exception ex) {
			log.warn("Failed reading editor metadata from {}: {}", resource.getFilename(), ex.getMessage());
		}
	}

	private void readOverridesResource(ObjectMapper mapper, Resource resource, Map<String, MutableMeta> map) {
		try (InputStream is = resource.getInputStream()) {
			JsonNode root = mapper.readTree(is);
			if (root == null || !root.isObject()) {
				return;
			}
			String version = firstNonBlank(readText(root, "templateVersion"), TEMPLATE_VERSION);
			JsonNode problems = root.get("problems");
			if (problems == null || !problems.isObject()) {
				return;
			}
			for (var entry : problems.properties()) {
				String key = entry.getKey().trim().toLowerCase(Locale.ROOT);
				JsonNode node = entry.getValue();
				if (node == null || !node.isObject()) {
					continue;
				}
				MutableMeta meta = map.computeIfAbsent(key, k -> new MutableMeta());
				meta.templateVersion = version;
				String pType = readText(node, "problemType");
				if (pType != null) meta.problemType = pType;
				String execMode = readText(node, "executionMode");
				if (execMode != null) meta.executionMode = execMode;
				String defLang = normalizeLang(readText(node, "defaultLanguage"));
				if (defLang != null) meta.defaultLanguage = defLang;
				List<String> accepted = readStringList(node.get("acceptedLanguages"), true);
				if (!accepted.isEmpty()) meta.acceptedLanguages = accepted;
				String entryPt = readText(node, "entryPoint");
				if (entryPt != null) meta.entryPoint = entryPt;
				String reqClass = readText(node, "requiredClass");
				if (reqClass != null) meta.requiredClass = reqClass;
				String reqMethod = readText(node, "requiredMethod");
				if (reqMethod != null) meta.requiredMethod = reqMethod;
				String inMode = readText(node, "inputMode");
				if (inMode != null) meta.inputMode = inMode;
				String outMode = readText(node, "outputMode");
				if (outMode != null) meta.outputMode = outMode;
				Map<String, String> starters = readStringMap(node.get("starterTemplates"));
				if (!starters.isEmpty()) {
					meta.starterTemplates.putAll(starters);
				}
				List<String> explanation = readStringList(node.get("starterExplanation"), false);
				if (!explanation.isEmpty()) {
					meta.starterExplanation = explanation;
				}
				String previewHtml = readText(node, "previewHtml");
				if (previewHtml != null) meta.previewHtml = previewHtml;
			}
		} catch (Exception ex) {
			log.warn("Failed reading editor overrides from {}: {}", resource.getFilename(), ex.getMessage());
		}
	}

	private static boolean isFrontendSubject(String subjectSlug) {
		return "html".equals(subjectSlug) || "css".equals(subjectSlug);
	}

	private static String defaultLanguageForSubject(String subjectSlug) {
		return switch (subjectSlug) {
			case "c" -> "c";
			case "cpp" -> "cpp";
			case "java", "dsa" -> "java";
			case "python", "os", "computer-networks", "dbms" -> "python";
			case "javascript" -> "javascript";
			case "html" -> "html";
			case "css" -> "css";
			default -> "java";
		};
	}

	private static String defaultEntryPoint(String lang, boolean isPractical) {
		if (isPractical || lang == null) {
			return isPractical ? "markup / stylesheet" : null;
		}
		return switch (lang) {
			case "java" -> "Main.main(String[] args)";
			case "c", "cpp" -> "main()";
			case "python" -> "solve()";
			case "javascript" -> "top-level stdin script";
			default -> null;
		};
	}

	private static String readText(JsonNode node, String field) {
		if (node == null || !node.has(field) || node.get(field).isNull()) {
			return null;
		}
		String val = node.get(field).asText(null);
		if (val == null || val.isBlank()) {
			return null;
		}
		return val;
	}

	private static String normalizeLang(String raw) {
		if (raw == null || raw.isBlank()) return null;
		return raw.trim().toLowerCase(Locale.ROOT);
	}

	private static List<String> readStringList(JsonNode node, boolean lowercase) {
		if (node == null || !node.isArray()) {
			return List.of();
		}
		List<String> out = new ArrayList<>();
		for (JsonNode item : node) {
			if (item != null && item.isTextual()) {
				String text = item.asText().trim();
				if (!text.isEmpty()) {
					out.add(lowercase ? text.toLowerCase(Locale.ROOT) : text);
				}
			}
		}
		return out;
	}

	private static Map<String, String> readStringMap(JsonNode node) {
		if (node == null || !node.isObject()) {
			return Map.of();
		}
		Map<String, String> out = new LinkedHashMap<>();
		for (var entry : node.properties()) {
			String key = normalizeLang(entry.getKey());
			if (key != null && entry.getValue() != null && entry.getValue().isTextual()) {
				String val = entry.getValue().asText();
				if (!val.isBlank()) {
					out.put(key, val);
				}
			}
		}
		return out;
	}

	private static String firstNonBlank(String... values) {
		for (String v : values) {
			if (v != null && !v.isBlank()) {
				return v;
			}
		}
		return null;
	}

	private static String firstOrNull(List<String> list) {
		return (list != null && !list.isEmpty()) ? list.get(0) : null;
	}

	private static final class MutableMeta {
		String problemType;
		String executionMode;
		String defaultLanguage;
		List<String> acceptedLanguages = List.of();
		String entryPoint;
		String requiredClass;
		String requiredMethod;
		String inputMode;
		String outputMode;
		Map<String, String> starterTemplates = new LinkedHashMap<>();
		List<String> starterExplanation = List.of();
		String previewHtml;
		String templateVersion = TEMPLATE_VERSION;

		EditorMetadata toImmutable() {
			return new EditorMetadata(
					problemType,
					executionMode,
					defaultLanguage,
					acceptedLanguages.isEmpty() ? List.of() : List.copyOf(acceptedLanguages),
					entryPoint,
					requiredClass,
					requiredMethod,
					inputMode,
					outputMode,
					starterTemplates.isEmpty() ? Map.of() : Collections.unmodifiableMap(new LinkedHashMap<>(starterTemplates)),
					starterExplanation.isEmpty() ? List.of() : List.copyOf(starterExplanation),
					previewHtml,
					templateVersion
			);
		}
	}
}
