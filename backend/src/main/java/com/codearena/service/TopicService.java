package com.codearena.service;

import com.codearena.dto.AdminTopicRequest;
import com.codearena.dto.AdminTopicResponse;
import com.codearena.dto.TopicResponse;
import com.codearena.entity.Subject;
import com.codearena.entity.Topic;
import com.codearena.entity.User;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.McqQuestionRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.TopicRepository;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages subject topics for both student read-only navigation and admin lifecycle operations.
 */
@Service
public class TopicService {

	private final TopicRepository topicRepository;
	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final McqQuestionRepository mcqQuestionRepository;
	private final AdminAuditService adminAuditService;

	public TopicService(
			TopicRepository topicRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			McqQuestionRepository mcqQuestionRepository,
			AdminAuditService adminAuditService
	) {
		this.topicRepository = topicRepository;
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.mcqQuestionRepository = mcqQuestionRepository;
		this.adminAuditService = adminAuditService;
	}

	@Transactional(readOnly = true)
	public List<TopicResponse> getPublishedTopicsBySubject(String subjectSlug) {
		String normalizedSlug = subjectSlug != null ? subjectSlug.trim().toLowerCase(Locale.ROOT) : "";
		Subject subject = subjectRepository.findBySlugAndActiveTrue(normalizedSlug)
				.filter(Subject::isAvailableToStudents)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectSlug));

		Map<Long, Long> codingCounts = toCountMap(problemRepository.countPublishedByTopic());
		Map<Long, Long> mcqCounts = toCountMap(mcqQuestionRepository.countPublishedByTopic());

		return topicRepository.findPublishedBySubjectSlug(subject.getSlug())
				.stream()
				.map(t -> toStudentResponse(
						t,
						codingCounts.getOrDefault(t.getId(), 0L),
						mcqCounts.getOrDefault(t.getId(), 0L)
				))
				.toList();
	}

	@Transactional(readOnly = true)
	public TopicResponse getPublishedTopicBySlug(String topicSlug, String subjectSlug) {
		String normalizedTopic = (topicSlug != null && !topicSlug.isBlank()) ? topicSlug.trim().toLowerCase(Locale.ROOT) : null;
		String normalizedSubject = (subjectSlug != null && !subjectSlug.isBlank()) ? subjectSlug.trim().toLowerCase(Locale.ROOT) : null;
		if (normalizedTopic == null) {
			throw new ResourceNotFoundException("Topic not found.");
		}

		List<Topic> matches = topicRepository.findPublishedBySlug(normalizedTopic, normalizedSubject);
		if (matches.isEmpty()) {
			throw new ResourceNotFoundException("Topic not found: " + topicSlug);
		}
		if (matches.size() > 1) {
			throw new DuplicateResourceException(
					"Multiple subjects contain a published topic with slug '" + normalizedTopic
							+ "'. Please specify subjectSlug."
			);
		}
		Topic topic = matches.get(0);

		Map<Long, Long> codingCounts = toCountMap(problemRepository.countPublishedByTopic());
		Map<Long, Long> mcqCounts = toCountMap(mcqQuestionRepository.countPublishedByTopic());

		return toStudentResponse(
				topic,
				codingCounts.getOrDefault(topic.getId(), 0L),
				mcqCounts.getOrDefault(topic.getId(), 0L)
		);
	}

	@Transactional(readOnly = true)
	public List<AdminTopicResponse> getAdminTopicsBySubject(Long subjectId) {
		if (!subjectRepository.existsById(subjectId)) {
			throw new ResourceNotFoundException("Subject not found.");
		}
		Map<Long, Long> codingCounts = toCountMap(problemRepository.countAllByTopic());
		Map<Long, Long> mcqCounts = toCountMap(mcqQuestionRepository.countAllByTopic());

		return topicRepository.findBySubjectIdOrderByDisplayOrderAscNameAsc(subjectId)
				.stream()
				.map(t -> toAdminResponse(
						t,
						codingCounts.getOrDefault(t.getId(), 0L),
						mcqCounts.getOrDefault(t.getId(), 0L)
				))
				.toList();
	}

	@Transactional
	public AdminTopicResponse createTopic(String adminEmail, Long subjectId, AdminTopicRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Subject subject = subjectRepository.findById(subjectId)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));

		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (topicRepository.existsBySubjectIdAndSlugIgnoreCase(subjectId, normalizedSlug)) {
			throw new DuplicateResourceException(
					"A topic with slug '" + normalizedSlug + "' already exists in this subject."
			);
		}

		Topic topic = new Topic();
		topic.setSubject(subject);
		topic.setName(request.name().trim());
		topic.setSlug(normalizedSlug);
		topic.setDescription(trimToNull(request.description()));
		topic.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : 0);
		topic.setPublished(Boolean.TRUE.equals(request.published()));
		topic.setUpdatedAt(Instant.now());

		Topic saved = topicRepository.save(topic);
		adminAuditService.recordAction(
				admin,
				"TOPIC_CREATED",
				"TOPIC",
				saved.getId(),
				"subjectId=" + subject.getId() + ",slug=" + saved.getSlug() + ",published=" + saved.getPublished()
		);
		return toAdminResponse(saved, 0L, 0L);
	}

	@Transactional
	public AdminTopicResponse updateTopic(String adminEmail, Long topicId, AdminTopicRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Topic topic = topicRepository.findByIdWithSubject(topicId)
				.orElseThrow(() -> new ResourceNotFoundException("Topic not found."));

		Long subjectId = topic.getSubject().getId();
		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (topicRepository.existsBySubjectIdAndSlugIgnoreCaseAndIdNot(subjectId, normalizedSlug, topicId)) {
			throw new DuplicateResourceException(
					"Another topic with slug '" + normalizedSlug + "' already exists in this subject."
			);
		}

		topic.setName(request.name().trim());
		topic.setSlug(normalizedSlug);
		topic.setDescription(trimToNull(request.description()));
		if (request.displayOrder() != null) {
			topic.setDisplayOrder(request.displayOrder());
		}
		if (request.published() != null) {
			topic.setPublished(request.published());
		}
		topic.setUpdatedAt(Instant.now());

		Topic saved = topicRepository.save(topic);
		adminAuditService.recordAction(
				admin,
				"TOPIC_EDITED",
				"TOPIC",
				saved.getId(),
				"subjectId=" + subjectId + ",slug=" + saved.getSlug() + ",published=" + saved.getPublished()
		);

		long codingCount = toCountMap(problemRepository.countAllByTopic()).getOrDefault(saved.getId(), 0L);
		long mcqCount = toCountMap(mcqQuestionRepository.countAllByTopic()).getOrDefault(saved.getId(), 0L);
		return toAdminResponse(saved, codingCount, mcqCount);
	}

	@Transactional
	public AdminTopicResponse setTopicPublished(String adminEmail, Long topicId, boolean published) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Topic topic = topicRepository.findByIdWithSubject(topicId)
				.orElseThrow(() -> new ResourceNotFoundException("Topic not found."));

		topic.setPublished(published);
		topic.setUpdatedAt(Instant.now());

		Topic saved = topicRepository.save(topic);
		adminAuditService.recordAction(
				admin,
				published ? "TOPIC_PUBLISHED" : "TOPIC_UNPUBLISHED",
				"TOPIC",
				saved.getId(),
				"subjectId=" + saved.getSubject().getId() + ",slug=" + saved.getSlug()
		);

		long codingCount = toCountMap(problemRepository.countAllByTopic()).getOrDefault(saved.getId(), 0L);
		long mcqCount = toCountMap(mcqQuestionRepository.countAllByTopic()).getOrDefault(saved.getId(), 0L);
		return toAdminResponse(saved, codingCount, mcqCount);
	}

	/**
	 * Validates that an optional topic exists and belongs to the specified subject.
	 */
	@Transactional(readOnly = true)
	public Topic resolveOptionalTopicForSubject(Long topicId, Long subjectId) {
		if (topicId == null) {
			return null;
		}
		Topic topic = topicRepository.findByIdWithSubject(topicId)
				.orElseThrow(() -> new ResourceNotFoundException("Topic not found."));
		if (!topic.getSubject().getId().equals(subjectId)) {
			throw new IllegalArgumentException("Topic does not belong to the specified subject.");
		}
		return topic;
	}

	private TopicResponse toStudentResponse(Topic topic, long codingCount, long mcqCount) {
		Subject subject = topic.getSubject();
		return new TopicResponse(
				topic.getId(),
				subject.getId(),
				subject.getSlug(),
				subject.getName(),
				topic.getSlug(),
				topic.getName(),
				topic.getDescription(),
				topic.getDisplayOrder(),
				codingCount,
				mcqCount
		);
	}

	private AdminTopicResponse toAdminResponse(Topic topic, long codingCount, long mcqCount) {
		Subject subject = topic.getSubject();
		return new AdminTopicResponse(
				topic.getId(),
				subject.getId(),
				subject.getSlug(),
				subject.getName(),
				topic.getSlug(),
				topic.getName(),
				topic.getDescription(),
				topic.getDisplayOrder(),
				Boolean.TRUE.equals(topic.getPublished()),
				codingCount,
				mcqCount,
				topic.getCreatedAt(),
				topic.getUpdatedAt()
		);
	}

	private Map<Long, Long> toCountMap(List<Object[]> rows) {
		Map<Long, Long> map = new HashMap<>();
		if (rows == null) {
			return map;
		}
		for (Object[] row : rows) {
			if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
				map.put(id.longValue(), cnt.longValue());
			}
		}
		return map;
	}

	private String trimToNull(String value) {
		if (value == null) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
