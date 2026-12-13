package com.codearena.controller;

import com.codearena.dto.SubjectResponse;
import com.codearena.service.SubjectService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes read-only subject catalog endpoints.
 */
@RestController
@RequestMapping("/api")
public class SubjectController {

	private final SubjectService subjectService;

	public SubjectController(SubjectService subjectService) {
		this.subjectService = subjectService;
	}

	@GetMapping("/subjects")
	public ResponseEntity<List<SubjectResponse>> getSubjects() {
		return ResponseEntity.ok(subjectService.getActiveSubjects());
	}
}
