package com.codearena.service;

import com.codearena.dto.AdminNotificationStatsResponse;
import com.codearena.dto.AdminSendNotificationRequest;
import com.codearena.dto.MarkAllReadResponse;
import com.codearena.dto.NotificationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.UnreadCountResponse;
import com.codearena.entity.Announcement;
import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementType;
import com.codearena.entity.Notification;
import com.codearena.entity.NotificationType;
import com.codearena.entity.Problem;
import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.NotificationRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.UserRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages student Notification Centre queries, read-state updates, and transactional
 * notification generation when problems, subjects, or announcements are published.
 */
@Service
public class NotificationService {

	private static final int MAX_PAGE_SIZE = 50;

	private final NotificationRepository notificationRepository;
	private final UserRepository userRepository;
	private final SubjectRepository subjectRepository;
	private final AdminAuditService adminAuditService;

	public NotificationService(
			NotificationRepository notificationRepository,
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			AdminAuditService adminAuditService
	) {
		this.notificationRepository = notificationRepository;
		this.userRepository = userRepository;
		this.subjectRepository = subjectRepository;
		this.adminAuditService = adminAuditService;
	}

	@Transactional(readOnly = true)
	public PagedResponse<NotificationResponse> getNotifications(
			String email,
			String filter,
			int page,
			int size
	) {
		User user = requireActiveUser(email);
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		PageRequest pageable = PageRequest.of(safePage, safeSize);

		String normalizedFilter = filter != null ? filter.trim().toLowerCase(Locale.ROOT) : "all";
		Page<Notification> result = switch (normalizedFilter) {
			case "unread" -> notificationRepository.findByUserIdAndReadOrderByCreatedAtDescIdDesc(
					user.getId(), false, pageable);
			case "read" -> notificationRepository.findByUserIdAndReadOrderByCreatedAtDescIdDesc(
					user.getId(), true, pageable);
			default -> notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(
					user.getId(), pageable);
		};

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
	public UnreadCountResponse getUnreadCount(String email) {
		User user = requireActiveUser(email);
		return new UnreadCountResponse(notificationRepository.countByUserIdAndReadFalse(user.getId()));
	}

	@Transactional
	public NotificationResponse markAsRead(String email, Long notificationId) {
		User user = requireActiveUser(email);
		Notification notification = notificationRepository.findByIdAndUserId(notificationId, user.getId())
				.orElseThrow(() -> new ResourceNotFoundException("Notification not found."));

		if (!Boolean.TRUE.equals(notification.getRead())) {
			notification.setRead(true);
			notification.setReadAt(Instant.now());
			notification = notificationRepository.save(notification);
		}
		return toResponse(notification);
	}

	@Transactional
	public MarkAllReadResponse markAllAsRead(String email) {
		User user = requireActiveUser(email);
		int updated = notificationRepository.markAllAsReadByUserId(user.getId(), Instant.now());
		return new MarkAllReadResponse(updated);
	}

	@Transactional
	public int notifyProblemPublished(Problem problem, Subject subject) {
		if (problem == null || !Boolean.TRUE.equals(problem.getPublished()) || subject == null) {
			return 0;
		}
		String eventKey = "problem-published:" + problem.getId();
		String title = "New Problem Available!";
		String message = "A new " + problem.getDifficulty().name() + " problem has been published in "
				+ subject.getName() + ". Start solving it now.";
		String targetUrl = "/workspace/" + problem.getSlug();
		List<User> recipients = userRepository.findByRoleAndActiveTrue(UserRole.STUDENT);
		return createDeduplicatedNotifications(recipients, title, message, NotificationType.NEW_PROBLEM, targetUrl, eventKey);
	}

	@Transactional
	public int notifySubjectPublished(Subject subject) {
		if (subject == null || !Boolean.TRUE.equals(subject.getActive())
				|| !Boolean.TRUE.equals(subject.getPublished())
				|| Boolean.TRUE.equals(subject.getComingSoon())) {
			return 0;
		}
		String eventKey = "subject-published:" + subject.getId();
		String title = "New Subject Available!";
		String message = "A new subject has been added to CodeArena: " + subject.getName() + ".";
		String targetUrl = "/subjects/" + subject.getSlug();
		List<User> recipients = userRepository.findByRoleAndActiveTrue(UserRole.STUDENT);
		return createDeduplicatedNotifications(recipients, title, message, NotificationType.NEW_SUBJECT, targetUrl, eventKey);
	}

	@Transactional
	public int notifyAnnouncementPublished(Announcement announcement) {
		if (announcement == null) {
			return 0;
		}
		String eventKey = "announcement-published:" + announcement.getId();
		String title = "CodeArena Announcement: " + announcement.getTitle();
		String message = announcement.getMessage();
		NotificationType type = mapNotificationType(announcement.getType());
		String targetUrl = resolveAnnouncementTargetUrl(announcement);

		List<User> recipients = resolveAudienceUsers(announcement.getAudience(), announcement.getTargetSubjectSlug());
		return createDeduplicatedNotifications(recipients, title, message, type, targetUrl, eventKey);
	}

	@Transactional
	public int sendTargetedNotification(User adminUser, AdminSendNotificationRequest request) {
		String normalizedScope = request.scope().trim().toUpperCase(Locale.ROOT);
		List<User> recipients;
		switch (normalizedScope) {
			case "ALL_USERS" -> recipients = userRepository.findByActiveTrue();
			case "ACTIVE_STUDENTS" -> recipients = userRepository.findByRoleAndActiveTrue(UserRole.STUDENT);
			case "SUBJECT_STUDENTS" -> {
				if (request.subjectSlug() == null || request.subjectSlug().isBlank()) {
					throw new IllegalArgumentException("Subject slug is required for subject-targeted notifications.");
				}
				recipients = resolveAudienceUsers(AnnouncementAudience.SUBJECT_STUDENTS, request.subjectSlug().trim());
			}
			case "INDIVIDUAL_USER" -> {
				if (request.userId() == null) {
					throw new IllegalArgumentException("User ID is required for individual notifications.");
				}
				User targetUser = userRepository.findById(request.userId())
						.filter(u -> Boolean.TRUE.equals(u.getActive()))
						.orElseThrow(() -> new ResourceNotFoundException("Target active user not found."));
				recipients = List.of(targetUser);
			}
			default -> throw new IllegalArgumentException(
					"Unsupported notification scope. Allowed: ALL_USERS, ACTIVE_STUDENTS, SUBJECT_STUDENTS, INDIVIDUAL_USER.");
		}

		int created = 0;
		String cleanTargetUrl = sanitizeTargetUrl(request.targetUrl());
		List<Notification> batch = new ArrayList<>(recipients.size());
		for (User recipient : recipients) {
			Notification notification = new Notification();
			notification.setUser(recipient);
			notification.setTitle(request.title().trim());
			notification.setMessage(request.message().trim());
			notification.setType(request.type());
			notification.setTargetUrl(cleanTargetUrl);
			notification.setRead(false);
			batch.add(notification);
			created++;
		}
		if (!batch.isEmpty()) {
			notificationRepository.saveAll(batch);
		}

		adminAuditService.recordAction(
				adminUser,
				"NOTIFICATION_SENT",
				"NOTIFICATION",
				null,
				"scope=" + normalizedScope + ",recipients=" + created
		);
		return created;
	}

	@Transactional(readOnly = true)
	public AdminNotificationStatsResponse getAdminNotificationStats() {
		long total = notificationRepository.count();
		long unread = notificationRepository.countByReadFalse();
		List<AdminNotificationStatsResponse.RecentNotificationItem> recent = notificationRepository
				.findTop10ByOrderByCreatedAtDescIdDesc()
				.stream()
				.map(n -> new AdminNotificationStatsResponse.RecentNotificationItem(
						n.getId(),
						n.getUser() != null ? n.getUser().getUsername() : "unknown",
						n.getTitle(),
						n.getMessage(),
						n.getType().name(),
						Boolean.TRUE.equals(n.getRead()),
						n.getCreatedAt()
				))
				.toList();
		return new AdminNotificationStatsResponse(total, unread, recent);
	}

	private int createDeduplicatedNotifications(
			List<User> recipients,
			String title,
			String message,
			NotificationType type,
			String targetUrl,
			String eventKey
	) {
		if (recipients == null || recipients.isEmpty()) {
			return 0;
		}
		Set<Long> alreadyNotifiedUserIds = new HashSet<>(
				eventKey != null ? notificationRepository.findUserIdsByEventKey(eventKey) : List.of()
		);
		List<Notification> toSave = new ArrayList<>();
		for (User recipient : recipients) {
			if (recipient == null || recipient.getId() == null || alreadyNotifiedUserIds.contains(recipient.getId())) {
				continue;
			}
			Notification notification = new Notification();
			notification.setUser(recipient);
			notification.setTitle(title);
			notification.setMessage(message);
			notification.setType(type);
			notification.setTargetUrl(targetUrl);
			notification.setEventKey(eventKey);
			notification.setRead(false);
			toSave.add(notification);
			alreadyNotifiedUserIds.add(recipient.getId());
		}
		if (!toSave.isEmpty()) {
			notificationRepository.saveAll(toSave);
		}
		return toSave.size();
	}

	private List<User> resolveAudienceUsers(AnnouncementAudience audience, String targetSubjectSlug) {
		if (audience == null || audience == AnnouncementAudience.ALL_USERS) {
			return userRepository.findByActiveTrue();
		}
		if (audience == AnnouncementAudience.ACTIVE_STUDENTS) {
			return userRepository.findByRoleAndActiveTrue(UserRole.STUDENT);
		}
		if (targetSubjectSlug == null || targetSubjectSlug.isBlank()) {
			throw new IllegalArgumentException("Target subject slug is required for subject audience.");
		}
		String normalizedSlug = targetSubjectSlug.trim();
		subjectRepository.findBySlugIgnoreCase(normalizedSlug)
				.orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + normalizedSlug));

		List<Long> userIds = userRepository.findActiveUserIdsWithSubmissionsInSubject(normalizedSlug);
		if (userIds.isEmpty()) {
			return List.of();
		}
		return userRepository.findAllById(userIds);
	}

	private NotificationType mapNotificationType(AnnouncementType type) {
		if (type == null) {
			return NotificationType.GENERAL;
		}
		return switch (type) {
			case NEW_PROBLEM -> NotificationType.NEW_PROBLEM;
			case NEW_SUBJECT -> NotificationType.NEW_SUBJECT;
			case MAINTENANCE -> NotificationType.MAINTENANCE;
			case IMPORTANT -> NotificationType.IMPORTANT;
			case GENERAL -> NotificationType.GENERAL;
		};
	}

	private String resolveAnnouncementTargetUrl(Announcement announcement) {
		if (announcement.getTargetSubjectSlug() != null && !announcement.getTargetSubjectSlug().isBlank()) {
			return "/subjects/" + announcement.getTargetSubjectSlug().trim();
		}
		return "/notifications";
	}

	String sanitizeTargetUrl(String targetUrl) {
		if (targetUrl == null || targetUrl.isBlank()) {
			return "/notifications";
		}
		String trimmed = targetUrl.trim();
		if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.contains("\\")) {
			throw new IllegalArgumentException("Target URL must be a relative in-app route starting with a single '/'.");
		}
		for (int i = 0; i < trimmed.length(); i++) {
			char ch = trimmed.charAt(i);
			if (ch < 0x20 || ch == 0x7F) {
				throw new IllegalArgumentException("Target URL must not contain control characters.");
			}
		}
		try {
			java.net.URI parsed = java.net.URI.create(trimmed);
			if (parsed.getScheme() != null || parsed.getHost() != null || parsed.getRawAuthority() != null) {
				throw new IllegalArgumentException("Target URL must be a relative in-app route starting with a single '/'.");
			}
		} catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("Target URL must be a valid relative in-app route starting with a single '/'.");
		}
		return trimmed;
	}

	private User requireActiveUser(String email) {
		if (email == null || email.isBlank()) {
			throw new InvalidCredentialsException("Authentication required.");
		}
		return userRepository.findByEmailIgnoreCase(email.trim())
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new InvalidCredentialsException("Authenticated user not found."));
	}

	private NotificationResponse toResponse(Notification notification) {
		return new NotificationResponse(
				notification.getId(),
				notification.getTitle(),
				notification.getMessage(),
				notification.getType(),
				notification.getTargetUrl(),
				Boolean.TRUE.equals(notification.getRead()),
				notification.getCreatedAt(),
				notification.getReadAt()
		);
	}
}
