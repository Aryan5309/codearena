package com.codearena.service;

import com.codearena.entity.Problem;
import com.codearena.entity.ProblemHint;
import com.codearena.entity.ProblemMetadata;
import com.codearena.repository.ProblemHintRepository;
import com.codearena.repository.ProblemMetadataRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Shared additive helper used by problem-bank importers to seed progressive hints
 * ({@code problem_hints}) and structured explanation metadata ({@code problem_metadata})
 * without overwriting existing admin-owned edits.
 */
@Component
public class ProblemHintImportSupport {

	private final ProblemHintRepository problemHintRepository;
	private final ProblemMetadataRepository problemMetadataRepository;
	private final ObjectMapper objectMapper;

	public ProblemHintImportSupport(
			ProblemHintRepository problemHintRepository,
			ProblemMetadataRepository problemMetadataRepository,
			ObjectMapper objectMapper
	) {
		this.problemHintRepository = problemHintRepository;
		this.problemMetadataRepository = problemMetadataRepository;
		this.objectMapper = objectMapper;
	}

	/**
	 * Saves progressive hints (1..3) for a problem ONLY for hint orders that do not yet exist.
	 * Accepts both structured object entries ({@code {order, type, title, content}}) and
	 * legacy plain-string entries (mapping index 0/1/2 -> orders 1/2/3).
	 */
	public int seedMissingHints(Problem problem, JsonNode hintsNode) {
		if (problem == null || problem.getId() == null || hintsNode == null || !hintsNode.isArray()) {
			return 0;
		}
		int inserted = 0;
		Instant now = Instant.now();
		int idx = 0;
		for (JsonNode entry : hintsNode) {
			idx++;
			int order;
			String type;
			String title;
			String content;
			if (entry.isObject()) {
				order = entry.path("order").asInt(entry.path("hintOrder").asInt(idx));
				if (order < 1 || order > 3) continue;
				type = normalizeType(entry.path("type").asText(entry.path("hintType").asText("")), order);
				title = truncate(entry.path("title").asText(defaultTitleForOrder(order)).trim(), 120);
				content = entry.path("content").asText("").trim();
			} else if (entry.isTextual()) {
				order = idx;
				if (order < 1 || order > 3) continue;
				type = ProblemHint.defaultTypeForOrder(order);
				title = defaultTitleForOrder(order);
				content = entry.asText("").trim();
			} else {
				continue;
			}
			if (content.isEmpty()) continue;
			if (problemHintRepository.findByProblemIdAndHintOrder(problem.getId(), order).isPresent()) {
				continue;
			}
			ProblemHint hint = new ProblemHint();
			hint.setProblem(problem);
			hint.setHintOrder(order);
			hint.setHintType(type);
			hint.setTitle(title.isEmpty() ? defaultTitleForOrder(order) : title);
			hint.setContent(content);
			hint.setUpdatedAt(now);
			problemHintRepository.save(hint);
			inserted++;
		}
		return inserted;
	}

	/**
	 * Fills missing {@code taskStepsJson}, {@code learningObjectivesJson},
	 * {@code sampleExplanationsJson}, and {@code edgeCasesJson} fields on {@link ProblemMetadata}
	 * without modifying non-null admin values.
	 */
	public void fillMissingStructuredMetadata(ProblemMetadata meta, JsonNode node) {
		if (meta == null || node == null) {
			return;
		}
		boolean changed = false;
		if (isBlank(meta.getTaskStepsJson())) {
			String json = toJsonArrayIfPresent(node.get("taskSteps"));
			if (json != null) {
				meta.setTaskStepsJson(json);
				changed = true;
			}
		}
		if (isBlank(meta.getLearningObjectivesJson())) {
			String json = toJsonArrayIfPresent(node.get("learningObjectives"));
			if (json != null) {
				meta.setLearningObjectivesJson(json);
				changed = true;
			}
		}
		if (isBlank(meta.getSampleExplanationsJson())) {
			String json = toJsonArrayIfPresent(node.get("sampleExplanations"));
			if (json != null) {
				meta.setSampleExplanationsJson(json);
				changed = true;
			}
		}
		if (isBlank(meta.getEdgeCasesJson())) {
			String json = toJsonArrayIfPresent(node.get("edgeCases"));
			if (json != null) {
				meta.setEdgeCasesJson(json);
				changed = true;
			}
		}
		if (changed) {
			meta.setUpdatedAt(Instant.now());
			problemMetadataRepository.save(meta);
		}
	}

	private String normalizeType(String raw, int order) {
		if (raw == null || raw.isBlank()) {
			return ProblemHint.defaultTypeForOrder(order);
		}
		String upper = raw.trim().toUpperCase();
		return switch (upper) {
			case ProblemHint.TYPE_CONCEPTUAL, ProblemHint.TYPE_APPROACH, ProblemHint.TYPE_IMPLEMENTATION -> upper;
			default -> ProblemHint.defaultTypeForOrder(order);
		};
	}

	private String defaultTitleForOrder(int order) {
		return switch (order) {
			case 1 -> "Conceptual Hint";
			case 2 -> "Approach Hint";
			default -> "Implementation Hint";
		};
	}

	private String toJsonArrayIfPresent(JsonNode node) {
		if (node == null || !node.isArray() || node.isEmpty()) {
			return null;
		}
		List<String> items = new ArrayList<>(node.size());
		for (JsonNode child : node) {
			if (child.isTextual()) {
				String s = child.asText("").trim();
				if (!s.isEmpty()) items.add(s);
			}
		}
		if (items.isEmpty()) {
			return null;
		}
		try {
			return objectMapper.writeValueAsString(items);
		} catch (Exception ex) {
			return null;
		}
	}

	private boolean isBlank(String s) {
		return s == null || s.isBlank();
	}

	private String truncate(String s, int max) {
		return s.length() <= max ? s : s.substring(0, max);
	}
}
