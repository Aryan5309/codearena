package com.codearena.service;

import com.codearena.dto.AdminAnnouncementRequest;
import com.codearena.dto.AdminAnnouncementResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.PublicAnnouncementResponse;
import com.codearena.entity.Announcement;
import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.AnnouncementRepository;
import com.codearena.repository.SubjectRepository;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative lifecycle service for platform announcements.
 * Publishing dispatches persistent notifications; unpublishing or archiving preserves notification history.
 */
@Service
public class AdminAnnouncementService {

	private static final int MAX_PAGE_SIZE = 50;

	private final AnnouncementRepository announcementRepository;
	private final SubjectRepository subjectRepository;
	private final NotificationService notificationService;
	private final AdminAuditService adminAuditService;

	public AdminAnnouncementService(
			AnnouncementRepository announcementRepository,
			SubjectRepository subjectRepository,
			NotificationService notificationService,
			AdminAuditService adminAuditService
	) {
		this.announcementRepository = announcementRepository;
		this.subjectRepository = subjectRepository;
		this.notificationService = notificationService;
		this.adminAuditService = adminAuditService;
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminAnnouncementResponse> getAnnouncements(
			AnnouncementStatus status,
			AnnouncementType type,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		PageRequest pageable = PageRequest.of(safePage, safeSize);

		Page<Announcement> result;
		if (status != null && type != null) {
			result = announcementRepository.findByStatusAndTypeOrderByCreatedAtDescIdDesc(status, type, pageable);
		} else if (status != null) {
			result = announcementRepository.findByStatusOrderByCreatedAtDescIdDesc(status, pageable);
		} else if (type != null) {
			result = announcementRepository.findByTypeOrderByCreatedAtDescIdDesc(type, pageable);
		} else {
			result = announcementRepository.findAllByOrderByCreatedAtDescIdDesc(pageable);
		}

		return new PagedResponse<>(
				result.getContent().stream().map(this::toResponse).toList(),
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	@Transactional(readOnly = true)
	public PagedResponse<PublicAnnouncementResponse> getPublishedAnnouncements(
			AnnouncementType type,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		PageRequest pageable = PageRequest.of(safePage, safeSize);

		Page<Announcement> result = type != null
				? announcementRepository.findByStatusAndTypeOrderByPublishedAtDescIdDesc(
						AnnouncementStatus.PUBLISHED, type, pageable)
				: announcementRepository.findByStatusOrderByPublishedAtDescIdDesc(
						AnnouncementStatus.PUBLISHED, pageable);

		return new PagedResponse<>(
				result.getContent().stream().map(this::toPublicResponse).toList(),
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	@Transactional
	public AdminAnnouncementResponse createAnnouncement(
			String adminEmail,
			AdminAnnouncementRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		validateAudienceTarget(request.audience(), request.targetSubjectSlug());

		Announcement announcement = new Announcement();
		announcement.setTitle(request.title().trim());
		announcement.setMessage(request.message().trim());
		announcement.setType(request.type());
		announcement.setAudience(request.audience());
		announcement.setTargetSubjectSlug(trimOrNull(request.targetSubjectSlug()));
		announcement.setCreatedBy(admin);

		boolean publishNow = Boolean.TRUE.equals(request.publishImmediately());
		if (publishNow) {
			announcement.setStatus(AnnouncementStatus.PUBLISHED);
			announcement.setPublishedAt(Instant.now());
		} else {
			announcement.setStatus(AnnouncementStatus.DRAFT);
		}

		Announcement saved = announcementRepository.save(announcement);
		adminAuditService.recordAction(
				admin,
				"ANNOUNCEMENT_CREATED",
				"ANNOUNCEMENT",
				saved.getId(),
				"type=" + saved.getType() + ",status=" + saved.getStatus()
		);

		if (publishNow) {
			int delivered = notificationService.notifyAnnouncementPublished(saved);
			adminAuditService.recordAction(
					admin,
					"ANNOUNCEMENT_PUBLISHED",
					"ANNOUNCEMENT",
					saved.getId(),
					"recipients=" + delivered
			);
		}
		return toResponse(saved);
	}

	@Transactional
	public AdminAnnouncementResponse updateAnnouncement(
			String adminEmail,
			Long id,
			AdminAnnouncementRequest request
	) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Announcement announcement = announcementRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Announcement not found."));

		validateAudienceTarget(request.audience(), request.targetSubjectSlug());

		announcement.setTitle(request.title().trim());
		announcement.setMessage(request.message().trim());
		announcement.setType(request.type());
		announcement.setAudience(request.audience());
		announcement.setTargetSubjectSlug(trimOrNull(request.targetSubjectSlug()));
		announcement.setUpdatedAt(Instant.now());

		Announcement saved = announcementRepository.save(announcement);
		adminAuditService.recordAction(
				admin,
				"ANNOUNCEMENT_EDITED",
				"ANNOUNCEMENT",
				saved.getId(),
				"type=" + saved.getType()
		);
		return toResponse(saved);
	}

	@Transactional
	public AdminAnnouncementResponse publishAnnouncement(String adminEmail, Long id) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Announcement announcement = announcementRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Announcement not found."));

		announcement.setStatus(AnnouncementStatus.PUBLISHED);
		if (announcement.getPublishedAt() == null) {
			announcement.setPublishedAt(Instant.now());
		}
		announcement.setUpdatedAt(Instant.now());

		Announcement saved = announcementRepository.save(announcement);
		int delivered = notificationService.notifyAnnouncementPublished(saved);

		adminAuditService.recordAction(
				admin,
				"ANNOUNCEMENT_PUBLISHED",
				"ANNOUNCEMENT",
				saved.getId(),
				"recipients=" + delivered
		);
		return toResponse(saved);
	}

	@Transactional
	public AdminAnnouncementResponse unpublishAnnouncement(String adminEmail, Long id) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Announcement announcement = announcementRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Announcement not found."));

		announcement.setStatus(AnnouncementStatus.DRAFT);
		announcement.setUpdatedAt(Instant.now());

		Announcement saved = announcementRepository.save(announcement);
		adminAuditService.recordAction(
				admin,
				"ANNOUNCEMENT_UNPUBLISHED",
				"ANNOUNCEMENT",
				saved.getId(),
				null
		);
		return toResponse(saved);
	}

	@Transactional
	public AdminAnnouncementResponse archiveAnnouncement(String adminEmail, Long id) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		Announcement announcement = announcementRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Announcement not found."));

		announcement.setStatus(AnnouncementStatus.ARCHIVED);
		announcement.setUpdatedAt(Instant.now());

		Announcement saved = announcementRepository.save(announcement);
		adminAuditService.recordAction(
				admin,
				"ANNOUNCEMENT_ARCHIVED",
				"ANNOUNCEMENT",
				saved.getId(),
				null
		);
		return toResponse(saved);
	}

	private void validateAudienceTarget(AnnouncementAudience audience, String targetSubjectSlug) {
		if (audience == AnnouncementAudience.SUBJECT_STUDENTS) {
			if (targetSubjectSlug == null || targetSubjectSlug.isBlank()) {
				throw new IllegalArgumentException("Target subject slug is required when audience is SUBJECT_STUDENTS.");
			}
			subjectRepository.findBySlugIgnoreCase(targetSubjectSlug.trim())
					.orElseThrow(() -> new ResourceNotFoundException("Target subject not found: " + targetSubjectSlug.trim()));
		}
	}

	private String trimOrNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	private AdminAnnouncementResponse toResponse(Announcement a) {
		return new AdminAnnouncementResponse(
				a.getId(),
				a.getTitle(),
				a.getMessage(),
				a.getType(),
				a.getAudience(),
				a.getTargetSubjectSlug(),
				a.getStatus(),
				a.getCreatedBy() != null ? a.getCreatedBy().getUsername() : null,
				a.getCreatedAt(),
				a.getPublishedAt(),
				a.getUpdatedAt()
		);
	}

	private PublicAnnouncementResponse toPublicResponse(Announcement a) {
		return new PublicAnnouncementResponse(
				a.getId(),
				a.getTitle(),
				a.getMessage(),
				a.getType(),
				a.getAudience(),
				a.getTargetSubjectSlug(),
				a.getPublishedAt()
		);
	}
}
