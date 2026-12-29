package com.codearena.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

class ProblemEditorMetadataServiceTest {

	private final ProblemEditorMetadataService service = new ProblemEditorMetadataService();

	@Test
	void resolvesRepresentativeProblemsAcrossAllCategories() {
		// 1. C stdin/stdout pointer problem uses concise starter template
		var cMeta = service.resolve("c-pointer-swap-and-sum", "c", "CODING", List.of());
		assertEquals("c", cMeta.defaultLanguage());
		assertEquals("STDIN_STDOUT", cMeta.executionMode());
		assertTrue(cMeta.starterTemplates().get("c").contains("int main(void)"));
		assertTrue(cMeta.starterTemplates().get("c").trim().lines().count() <= 10);

		// 2. Java OOP class problem uses concise minimal Main starter (structure guidance lives in starterExplanation)
		var javaOop = service.resolve("java-abstract-shape-hierarchy", "java", "CODING", List.of());
		assertEquals("OOP_CLASS", javaOop.problemType());
		assertEquals("java", javaOop.defaultLanguage());
		assertTrue(javaOop.starterTemplates().get("java").contains("public class Main"));
		assertTrue(javaOop.starterTemplates().get("java").trim().lines().count() <= 10);
		assertFalse(javaOop.starterExplanation().isEmpty());

		// 3. Java 21 sealed type / record problem uses concise minimal Main starter
		var javaSealed = service.resolve("java-sealed-shape-dispatch", "java", "CODING", List.of("java"));
		assertEquals("OOP_CLASS", javaSealed.problemType());
		assertTrue(javaSealed.starterTemplates().get("java").contains("public class Main"));
		assertTrue(javaSealed.starterTemplates().get("java").trim().lines().count() <= 10);

		// 4. Python multi-language problem
		var pyMeta = service.resolve("py-string-title-slugify", "python", "CODING", List.of("python", "javascript", "java"));
		assertEquals("python", pyMeta.defaultLanguage());
		assertEquals(List.of("python", "javascript", "java"), pyMeta.acceptedLanguages());
		assertTrue(pyMeta.starterTemplates().containsKey("python"));

		// 5. JavaScript problem
		var jsMeta = service.resolve("js-array-chunk-paginate", "javascript", "CODING", List.of("javascript", "python"));
		assertEquals("javascript", jsMeta.defaultLanguage());
		assertTrue(jsMeta.starterTemplates().get("javascript").contains("readFileSync"));

		// 6. HTML practical exercise
		var htmlMeta = service.resolve("html-semantic-page-landmarks", "html", "PRACTICAL_FRONTEND", List.of());
		assertEquals("PRACTICAL_FRONTEND", htmlMeta.problemType());
		assertEquals("PRACTICAL_CHECKLIST", htmlMeta.executionMode());
		assertEquals(List.of("html"), htmlMeta.acceptedLanguages());

		// 7. CSS practical exercise includes safe previewHtml without scripts
		var cssMeta = service.resolve("css-flexbox-navbar", "css", "PRACTICAL_FRONTEND", List.of());
		assertEquals("PRACTICAL_FRONTEND", cssMeta.problemType());
		assertNotNull(cssMeta.previewHtml());
		assertTrue(cssMeta.previewHtml().contains("nav"));
		assertFalse(cssMeta.previewHtml().toLowerCase().contains("<script"));

		// 8. Legacy V3 or unknown slug falls back safely without title-keyword guessing
		var v3Fallback = service.resolve("two-sum", "dsa", null, List.of());
		assertEquals("STANDARD_IO", v3Fallback.problemType());
		assertEquals("STDIN_STDOUT", v3Fallback.executionMode());
		assertEquals("java", v3Fallback.defaultLanguage());
		assertTrue(v3Fallback.starterTemplates().isEmpty());
	}

	@Test
	void allFifteenCssProblemsProvideSafeScriptFreePreviewHtml() {
		List<String> cssSlugs = List.of(
				"css-flexbox-navbar",
				"css-perfect-center-card",
				"css-responsive-grid-cards",
				"css-sticky-header-zindex",
				"css-holy-grail-grid-areas",
				"css-design-token-theming",
				"css-fluid-typography-clamp",
				"css-equal-height-pricing-cards",
				"css-accessible-focus-reduced-motion",
				"css-aspect-ratio-overlay-badge",
				"css-box-model-sizing-reset",
				"css-responsive-sidebar-layout",
				"css-container-query-card",
				"css-print-stylesheet-resume",
				"css-accessible-table-scroll"
		);
		for (String slug : cssSlugs) {
			var meta = service.resolve(slug, "css", "PRACTICAL_FRONTEND", List.of());
			assertNotNull(meta.previewHtml(), "Missing previewHtml for " + slug);
			assertFalse(meta.previewHtml().isBlank(), "Blank previewHtml for " + slug);
			assertFalse(meta.previewHtml().toLowerCase().contains("<script"), "Script forbidden in " + slug);
		}
	}

	@Test
	void neverLeaksReferenceSolutionsFromStage20OrStage21Packs() throws Exception {
		ObjectMapper mapper = new ObjectMapper();
		PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
		String[] patterns = {
				"classpath*:content/problems/*-problems.json",
				"classpath*:content/problems/stage21/*-problems-s21.json"
		};

		int checked = 0;
		for (String pattern : patterns) {
			for (Resource resource : resolver.getResources(pattern)) {
				try (InputStream is = resource.getInputStream()) {
					JsonNode root = mapper.readTree(is);
					JsonNode items = root.has("problems") ? root.get("problems") : root;
					for (JsonNode item : items) {
						String slug = item.get("slug").asText();
						String subject = item.get("subjectSlug").asText();
						String refSol = item.hasNonNull("referenceSolution") ? item.get("referenceSolution").asText() : "";
						var meta = service.resolve(slug, subject, null, List.of());
						if (refSol.length() >= 80) {
							String serialized = mapper.writeValueAsString(meta);
							assertFalse(
									serialized.contains(refSol),
									"Reference solution leaked for slug: " + slug
							);
						}
						checked++;
					}
				}
			}
		}
		assertEquals(312, checked, "Expected to verify all 312 JSON problems");
	}

	@Test
	void allStarterTemplatesStayConciseAndAvoidLongPreSolvedScaffolds() throws Exception {
		ObjectMapper mapper = new ObjectMapper();
		PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
		String[] patterns = {
				"classpath*:content/problems/*-problems.json",
				"classpath*:content/problems/stage21/*-problems-s21.json"
		};

		for (String pattern : patterns) {
			for (Resource resource : resolver.getResources(pattern)) {
				try (InputStream is = resource.getInputStream()) {
					JsonNode root = mapper.readTree(is);
					JsonNode items = root.has("problems") ? root.get("problems") : root;
					for (JsonNode item : items) {
						String slug = item.get("slug").asText();
						String subject = item.get("subjectSlug").asText();
						var meta = service.resolve(slug, subject, null, List.of());
						for (var entry : meta.starterTemplates().entrySet()) {
							String code = entry.getValue() == null ? "" : entry.getValue().trim();
							long lineCount = code.isEmpty() ? 0 : code.lines().count();
							assertTrue(
									lineCount <= 10,
									"Starter template too long (" + lineCount + " lines) for " + slug + " [" + entry.getKey() + "]"
							);
						}
					}
				}
			}
		}
	}
}
