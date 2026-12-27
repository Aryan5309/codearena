package com.codearena.service;

import com.codearena.dto.AdminSubjectRequest;
import com.codearena.dto.AdminSubjectResponse;
import com.codearena.dto.AdminSubjectStatusRequest;
import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative CRUD and lifecycle management for subjects, integrated with notifications and auditing.
 */
@Service
public class AdminSubjectService {

	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final NotificationService notificationService;
	private final AdminAuditService adminAuditService;

	public AdminSubjectService(
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			NotificationService notificationService,
			AdminAuditService adminAuditService
	) {
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.notificationService = notificationService;
		this.adminAuditService = adminAuditService;
	}

	@Transactional(readOnly = true)
	public List<AdminSubjectResponse> getAllSubjects() {
		Map<Long, Long> publishedCounts = toCountMap(problemRepository.countPublishedBySubject());
		Map<Long, Long> totalCounts = toCountMap(problemRepository.countAllBySubject());

		return subjectRepository.findAllByOrderByDisplayOrderAscNameAsc()
				.stream()
				.map(s -> toResponse(
						s,
						publishedCounts.getOrDefault(s.getId(), 0L),
						totalCounts.getOrDefault(s.getId(), 0L)
				))
				.toList();
	}

	@Transactional
	public AdminSubjectResponse createSubject(String adminEmail, AdminSubjectRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (subjectRepository.existsBySlugIgnoreCase(normalizedSlug)) {
			throw new DuplicateResourceException("A subject with slug '" + normalizedSlug + "' already exists.");
		}

		Subject subject = new Subject();
		subject.setSlug(normalizedSlug);
		subject.setName(request.name().trim());
		subject.setCategory(request.category().trim());
		subject.setDescription(request.description() != null ? request.description().trim() : null);
		subject.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : 0);
		subject.setActive(request.active() != null ? request.active() : true);
		subject.setComingSoon(request.comingSoon() != null ? request.comingSoon() : false);
		subject.setPublished(request.published() != null ? request.published() : true);
		subject.setUpdatedAt(Instant.now());

		Subject saved = subjectRepository.save(subject);
		adminAuditService.recordAction(
				admin,
				"SUBJECT_CREATED",
				"SUBJECT",
				saved.getId(),
				"slug=" + saved.getSlug() + ",published=" + saved.getPublished()
		);

		if (isReadyForStudentAnnouncement(saved)) {
			notificationService.notifySubjectPublished(saved);
		}
		return toResponse(saved, 0L, 0L);
	}

	@Transactional
	public AdminSubjectResponse updateSubject(String adminEmail, Long id, AdminSubjectRequest request) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Subject subject = subjectRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));

		String normalizedSlug = request.slug().trim().toLowerCase(Locale.ROOT);
		if (subjectRepository.existsBySlugIgnoreCaseAndIdNot(normalizedSlug, id)) {
			throw new DuplicateResourceException("Another subject already uses slug '" + normalizedSlug + "'.");
		}

		boolean wasReady = isReadyForStudentAnnouncement(subject);

		subject.setSlug(normalizedSlug);
		subject.setName(request.name().trim());
		subject.setCategory(request.category().trim());
		subject.setDescription(request.description() != null ? request.description().trim() : null);
		if (request.displayOrder() != null) {
			subject.setDisplayOrder(request.displayOrder());
		}
		if (request.active() != null) {
			subject.setActive(request.active());
		}
		if (request.comingSoon() != null) {
			subject.setComingSoon(request.comingSoon());
		}
		if (request.published() != null) {
			subject.setPublished(request.published());
		}
		subject.setUpdatedAt(Instant.now());

		Subject saved = subjectRepository.save(subject);
		adminAuditService.recordAction(
				admin,
				"SUBJECT_EDITED",
				"SUBJECT",
				saved.getId(),
				"slug=" + saved.getSlug()
		);

		if (!wasReady && isReadyForStudentAnnouncement(saved)) {
			notificationService.notifySubjectPublished(saved);
			adminAuditService.recordAction(
					admin,
					"SUBJECT_PUBLISHED",
					"SUBJECT",
					saved.getId(),
					"slug=" + saved.getSlug()
			);
		}

		long publishedCount = toCountMap(problemRepository.countPublishedBySubject()).getOrDefault(saved.getId(), 0L);
		long totalCount = toCountMap(problemRepository.countAllBySubject()).getOrDefault(saved.getId(), 0L);
		return toResponse(saved, publishedCount, totalCount);
	}

	@Transactional
	public AdminSubjectResponse updateSubjectStatus(
			String adminEmail,
			Long id,
			AdminSubjectStatusRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Subject subject = subjectRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found."));

		boolean wasReady = isReadyForStudentAnnouncement(subject);

		if (request.active() != null) {
			subject.setActive(request.active());
		}
		if (request.comingSoon() != null) {
			subject.setComingSoon(request.comingSoon());
		}
		if (request.published() != null) {
			subject.setPublished(request.published());
		}
		subject.setUpdatedAt(Instant.now());

		Subject saved = subjectRepository.save(subject);
		boolean nowReady = isReadyForStudentAnnouncement(saved);

		adminAuditService.recordAction(
				admin,
				(!wasReady && nowReady) ? "SUBJECT_PUBLISHED" : "SUBJECT_STATUS_CHANGED",
				"SUBJECT",
				saved.getId(),
				"active=" + saved.getActive() + ",comingSoon=" + saved.getComingSoon() + ",published=" + saved.getPublished()
		);

		if (!wasReady && nowReady) {
			notificationService.notifySubjectPublished(saved);
		}

		long publishedCount = toCountMap(problemRepository.countPublishedBySubject()).getOrDefault(saved.getId(), 0L);
		long totalCount = toCountMap(problemRepository.countAllBySubject()).getOrDefault(saved.getId(), 0L);
		return toResponse(saved, publishedCount, totalCount);
	}

	private boolean isReadyForStudentAnnouncement(Subject subject) {
		return Boolean.TRUE.equals(subject.getActive())
				&& Boolean.TRUE.equals(subject.getPublished())
				&& !Boolean.TRUE.equals(subject.getComingSoon());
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

	private AdminSubjectResponse toResponse(Subject subject, long publishedCount, long totalCount) {
		return new AdminSubjectResponse(
				subject.getId(),
				subject.getSlug(),
				subject.getName(),
				subject.getCategory(),
				subject.getDescription(),
				subject.getDisplayOrder(),
				Boolean.TRUE.equals(subject.getActive()),
				Boolean.TRUE.equals(subject.getComingSoon()),
				Boolean.TRUE.equals(subject.getPublished()),
				publishedCount,
				totalCount,
				subject.getCreatedAt(),
				subject.getUpdatedAt()
		);
	}
}
