package com.codearena.controller;

import com.codearena.dto.AdminSubjectRequest;
import com.codearena.dto.AdminSubjectResponse;
import com.codearena.dto.AdminSubjectStatusRequest;
import com.codearena.service.AdminSubjectService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative CRUD and lifecycle endpoints for CodeArena subjects.
 */
@RestController
@RequestMapping("/api/admin/subjects")
@PreAuthorize("hasRole('ADMIN')")
public class AdminSubjectController {

	private final AdminSubjectService subjectService;

	public AdminSubjectController(AdminSubjectService subjectService) {
		this.subjectService = subjectService;
	}

	@GetMapping
	public ResponseEntity<List<AdminSubjectResponse>> getAllSubjects() {
		return ResponseEntity.ok(subjectService.getAllSubjects());
	}

	@PostMapping
	public ResponseEntity<AdminSubjectResponse> createSubject(
			@Valid @RequestBody AdminSubjectRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(subjectService.createSubject(authentication.getName(), request));
	}

	@PutMapping("/{id}")
	public ResponseEntity<AdminSubjectResponse> updateSubject(
			@PathVariable Long id,
			@Valid @RequestBody AdminSubjectRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(subjectService.updateSubject(authentication.getName(), id, request));
	}

	@PatchMapping("/{id}/status")
	public ResponseEntity<AdminSubjectResponse> updateSubjectStatus(
			@PathVariable Long id,
			@Valid @RequestBody AdminSubjectStatusRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(subjectService.updateSubjectStatus(authentication.getName(), id, request));
	}
}
