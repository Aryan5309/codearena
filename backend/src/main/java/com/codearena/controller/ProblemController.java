package com.codearena.controller;

import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.service.ProblemService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes read-only endpoints for browsing published problems by subject.
 */
@RestController
@RequestMapping("/api")
public class ProblemController {

	private final ProblemService problemService;

	public ProblemController(ProblemService problemService) {
		this.problemService = problemService;
	}

	@GetMapping("/subjects/{slug}/problems")
	public ResponseEntity<List<ProblemResponse>> getProblemsBySubject(
			@PathVariable String slug,
			@RequestParam(required = false) String difficulty,
			@RequestParam(required = false) String topicSlug,
			@RequestParam(required = false) String prep,
			@RequestParam(required = false) String pattern,
			@RequestParam(required = false) Integer semester,
			@RequestParam(required = false) String subjectCode,
			@RequestParam(required = false) Integer unit
	) {
		boolean hasTopic = topicSlug != null && !topicSlug.isBlank();
		boolean hasPrep = prep != null && !prep.isBlank();
		boolean hasStage21 = (pattern != null && !pattern.isBlank())
				|| semester != null
				|| (subjectCode != null && !subjectCode.isBlank());
		boolean hasUnit = unit != null;
		if (!hasTopic && !hasPrep && !hasStage21 && !hasUnit) {
			return ResponseEntity.ok(problemService.getPublishedProblemsBySubject(slug, difficulty));
		}
		if (!hasPrep && !hasStage21 && !hasUnit) {
			return ResponseEntity.ok(problemService.getPublishedProblemsBySubject(slug, difficulty, topicSlug));
		}
		if (!hasStage21 && !hasUnit) {
			return ResponseEntity.ok(problemService.getPublishedProblemsBySubject(slug, difficulty, topicSlug, prep));
		}
		if (!hasUnit) {
			return ResponseEntity.ok(problemService.getPublishedProblemsBySubject(
					slug, difficulty, topicSlug, prep, pattern, semester, subjectCode
			));
		}
		return ResponseEntity.ok(problemService.getPublishedProblemsBySubject(
				slug, difficulty, topicSlug, prep, pattern, semester, subjectCode, unit
		));
	}

	@GetMapping("/problems/{slug}")
	public ResponseEntity<ProblemDetailResponse> getProblemBySlug(@PathVariable String slug) {
		return ResponseEntity.ok(problemService.getPublishedProblemBySlug(slug));
	}
}
