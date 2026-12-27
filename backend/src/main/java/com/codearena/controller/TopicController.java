package com.codearena.controller;

import com.codearena.dto.TopicResponse;
import com.codearena.service.TopicService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student read-only endpoints for browsing published topics.
 */
@RestController
@RequestMapping("/api")
public class TopicController {

	private final TopicService topicService;

	public TopicController(TopicService topicService) {
		this.topicService = topicService;
	}

	@GetMapping("/subjects/{subjectSlug}/topics")
	public ResponseEntity<List<TopicResponse>> getTopicsBySubject(@PathVariable String subjectSlug) {
		return ResponseEntity.ok(topicService.getPublishedTopicsBySubject(subjectSlug));
	}

	@GetMapping("/topics/{topicSlug}")
	public ResponseEntity<TopicResponse> getTopicBySlug(
			@PathVariable String topicSlug,
			@RequestParam(required = false) String subjectSlug
	) {
		return ResponseEntity.ok(topicService.getPublishedTopicBySlug(topicSlug, subjectSlug));
	}
}
