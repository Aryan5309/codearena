package com.codearena.controller;

import com.codearena.dto.AdminTopicRequest;
import com.codearena.dto.AdminTopicResponse;
import com.codearena.service.TopicService;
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
 * Administrative CRUD and publication endpoints for subject topics.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTopicController {

	private final TopicService topicService;

	public AdminTopicController(TopicService topicService) {
		this.topicService = topicService;
	}

	@GetMapping("/subjects/{subjectId}/topics")
	public ResponseEntity<List<AdminTopicResponse>> getTopicsForSubject(@PathVariable Long subjectId) {
		return ResponseEntity.ok(topicService.getAdminTopicsBySubject(subjectId));
	}

	@PostMapping("/subjects/{subjectId}/topics")
	public ResponseEntity<AdminTopicResponse> createTopic(
			@PathVariable Long subjectId,
			@Valid @RequestBody AdminTopicRequest request,
			Authentication authentication
	) {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(topicService.createTopic(authentication.getName(), subjectId, request));
	}

	@PutMapping("/topics/{topicId}")
	public ResponseEntity<AdminTopicResponse> updateTopic(
			@PathVariable Long topicId,
			@Valid @RequestBody AdminTopicRequest request,
			Authentication authentication
	) {
		return ResponseEntity.ok(topicService.updateTopic(authentication.getName(), topicId, request));
	}

	@PatchMapping("/topics/{topicId}/publish")
	public ResponseEntity<AdminTopicResponse> publishTopic(
			@PathVariable Long topicId,
			Authentication authentication
	) {
		return ResponseEntity.ok(topicService.setTopicPublished(authentication.getName(), topicId, true));
	}

	@PatchMapping("/topics/{topicId}/unpublish")
	public ResponseEntity<AdminTopicResponse> unpublishTopic(
			@PathVariable Long topicId,
			Authentication authentication
	) {
		return ResponseEntity.ok(topicService.setTopicPublished(authentication.getName(), topicId, false));
	}
}
