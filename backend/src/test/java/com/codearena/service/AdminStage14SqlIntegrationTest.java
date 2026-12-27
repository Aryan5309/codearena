package com.codearena.service;

import com.codearena.dto.AdminAnnouncementRequest;
import com.codearena.dto.AdminAnnouncementResponse;
import com.codearena.dto.AdminProblemDetailResponse;
import com.codearena.dto.AdminProblemRequest;
import com.codearena.dto.AdminSendNotificationRequest;
import com.codearena.dto.AdminSubjectRequest;
import com.codearena.dto.AdminSubjectResponse;
import com.codearena.dto.AdminSubjectStatusRequest;
import com.codearena.dto.AdminTestCaseRequest;
import com.codearena.dto.NotificationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProblemDetailResponse;
import com.codearena.entity.AnnouncementAudience;
import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import com.codearena.entity.Difficulty;
import com.codearena.entity.NotificationType;
import com.codearena.entity.Subject;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.NotificationRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.UserRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		AdminAuditService.class,
		NotificationService.class,
		AdminSubjectService.class,
		AdminProblemService.class,
		AdminUserService.class,
		AdminSubmissionService.class,
		AdminAnnouncementService.class,
		AdminDashboardService.class,
		ProblemService.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_stage14_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
})
class AdminStage14SqlIntegrationTest {

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private SubjectRepository subjectRepository;

	@Autowired
	private NotificationRepository notificationRepository;

	@Autowired
	private AdminSubjectService adminSubjectService;

	@Autowired
	private AdminProblemService adminProblemService;

	@Autowired
	private AdminUserService adminUserService;

	@Autowired
	private AdminAnnouncementService adminAnnouncementService;

	@Autowired
	private AdminDashboardService adminDashboardService;

	@Autowired
	private AdminAuditService adminAuditService;

	@Autowired
	private NotificationService notificationService;

	@Autowired
	private ProblemService studentProblemService;

	private User admin;
	private User studentOne;
	private User studentTwo;

	@BeforeEach
	void setupUsers() {
		notificationRepository.deleteAll();
		admin = ensureUser("admin@codearena.local", "stage14_admin", "Owner Admin", UserRole.ADMIN, true, 0);
		studentOne = ensureUser("s1@college.edu", "stage14_s1", "Student One", UserRole.STUDENT, true, 30);
		studentTwo = ensureUser("s2@college.edu", "stage14_s2", "Student Two", UserRole.STUDENT, true, 10);
	}

	@Test
	void problemPublishValidationHiddenTestPrivacyAndDeduplicatedNotifications() {
		Subject dsa = subjectRepository.findBySlugIgnoreCase("dsa").orElseThrow();

		// 1. Draft problem cannot be published without test cases
		AdminProblemRequest invalidPublish = new AdminProblemRequest(
				dsa.getId(),
				"stage14-draft-problem",
				"Stage 14 Draft Problem",
				Difficulty.EASY,
				"Given an integer n, print n doubled.",
				"1 <= n <= 100",
				"Integer n",
				"2 * n",
				"5",
				"10",
				"Multiply input by 2.",
				15,
				99,
				true,
				List.of()
		);

		assertThatThrownBy(() -> adminProblemService.createProblem(admin.getEmail(), invalidPublish))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("test case");

		// 2. Create draft problem with 1 sample and 1 hidden test case -> no notifications sent yet
		AdminProblemRequest draftRequest = new AdminProblemRequest(
				dsa.getId(),
				"stage14-double-num",
				"Double Number",
				Difficulty.EASY,
				"Given an integer n, print n doubled.",
				"1 <= n <= 100",
				"Integer n",
				"2 * n",
				"5",
				"10",
				"Multiply by 2.",
				15,
				12,
				false,
				List.of(
						new AdminTestCaseRequest("5", "10", true, 1),
						new AdminTestCaseRequest("42", "84", false, 2)
				)
		);

		AdminProblemDetailResponse createdDraft = adminProblemService.createProblem(admin.getEmail(), draftRequest);
		assertThat(createdDraft.published()).isFalse();
		assertThat(createdDraft.testCases()).hasSize(2);
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isZero();

		// 3. Publish problem -> notifications dispatched once to students; re-publish does NOT duplicate
		adminProblemService.setProblemPublished(admin.getEmail(), createdDraft.id(), true);
		adminProblemService.setProblemPublished(admin.getEmail(), createdDraft.id(), false);
		adminProblemService.setProblemPublished(admin.getEmail(), createdDraft.id(), true);

		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isEqualTo(1);
		assertThat(notificationService.getUnreadCount(studentTwo.getEmail()).unreadCount()).isEqualTo(1);

		PagedResponse<NotificationResponse> s1Notifs = notificationService.getNotifications(
				studentOne.getEmail(), "all", 0, 10);
		assertThat(s1Notifs.items()).hasSize(1);
		assertThat(s1Notifs.items().get(0).title()).isEqualTo("New Problem Available!");
		assertThat(s1Notifs.items().get(0).message()).contains("EASY").contains("Data Structures");

		// 4. Student-facing ProblemService returns ONLY sample test case, NEVER hidden test case ("42" / "84")
		ProblemDetailResponse studentDetail = studentProblemService.getPublishedProblemBySlug("stage14-double-num");
		assertThat(studentDetail.sampleTestCases()).hasSize(1);
		assertThat(studentDetail.sampleTestCases().get(0).inputData()).isEqualTo("5");
		assertThat(studentDetail.explanation()).isEqualTo("Multiply by 2.");

		// 5. Notification ownership check: studentTwo CANNOT mark studentOne's notification as read
		Long s1NotifId = s1Notifs.items().get(0).id();
		assertThatThrownBy(() -> notificationService.markAsRead(studentTwo.getEmail(), s1NotifId))
				.isInstanceOf(ResourceNotFoundException.class);

		// StudentOne marks own notification as read -> unread count drops to 0
		NotificationResponse marked = notificationService.markAsRead(studentOne.getEmail(), s1NotifId);
		assertThat(marked.read()).isTrue();
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isZero();

		// 6. Cannot delete the last remaining test case of a published problem
		Long sampleId = createdDraft.testCases().get(0).id();
		Long hiddenId = createdDraft.testCases().get(1).id();
		adminProblemService.deleteTestCase(admin.getEmail(), createdDraft.id(), hiddenId);
		assertThatThrownBy(() -> adminProblemService.deleteTestCase(admin.getEmail(), createdDraft.id(), sampleId))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("at least one test case");
	}

	@Test
	void subjectPublishAnnouncementHistoryPreservationAndAdminSelfProtection() {
		// 1. Create Coming Soon subject -> no notification yet
		AdminSubjectResponse rust = adminSubjectService.createSubject(
				admin.getEmail(),
				new AdminSubjectRequest("rust-stage14", "Rust Programming", "Programming", "Systems", 20, true, true, true)
		);
		assertThat(rust.comingSoon()).isTrue();
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isZero();

		// 2. Publish subject -> creates "New Subject Available!" notification
		adminSubjectService.updateSubjectStatus(
				admin.getEmail(),
				rust.id(),
				new AdminSubjectStatusRequest(true, false, true)
		);
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isEqualTo(1);

		// 3. Create & publish announcement -> creates "CodeArena Announcement" notification
		AdminAnnouncementResponse ann = adminAnnouncementService.createAnnouncement(
				admin.getEmail(),
				new AdminAnnouncementRequest(
						"Winter Contest",
						"Join the weekend practice challenge!",
						AnnouncementType.IMPORTANT,
						AnnouncementAudience.ACTIVE_STUDENTS,
						null,
						true
				)
		);
		assertThat(ann.status()).isEqualTo(AnnouncementStatus.PUBLISHED);
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isEqualTo(2);
		assertThat(adminAnnouncementService.getPublishedAnnouncements(null, 0, 20).totalElements()).isEqualTo(1);

		// Create a draft announcement — must NOT appear in public published announcements
		adminAnnouncementService.createAnnouncement(
				admin.getEmail(),
				new AdminAnnouncementRequest(
						"Internal Draft",
						"Not published yet.",
						AnnouncementType.GENERAL,
						AnnouncementAudience.ALL_USERS,
						null,
						false
				)
		);
		assertThat(adminAnnouncementService.getPublishedAnnouncements(null, 0, 20).totalElements()).isEqualTo(1);

		// Archive & unpublish do NOT delete existing student notification history, and hide from public updates
		adminAnnouncementService.archiveAnnouncement(admin.getEmail(), ann.id());
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isEqualTo(2);
		assertThat(adminAnnouncementService.getPublishedAnnouncements(null, 0, 20).totalElements()).isZero();

		// Mark all as read for studentOne
		assertThat(notificationService.markAllAsRead(studentOne.getEmail()).updatedCount()).isEqualTo(2);
		assertThat(notificationService.getUnreadCount(studentOne.getEmail()).unreadCount()).isZero();

		// 4. Owner admin cannot deactivate self or only active admin
		assertThatThrownBy(() -> adminUserService.updateUserStatus(admin.getEmail(), admin.getId(), false))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("cannot deactivate your own");

		// Can deactivate studentTwo and re-activate
		adminUserService.updateUserStatus(admin.getEmail(), studentTwo.getId(), false);
		assertThat(userRepository.findById(studentTwo.getId()).orElseThrow().getActive()).isFalse();
		adminUserService.updateUserStatus(admin.getEmail(), studentTwo.getId(), true);
		assertThat(userRepository.findById(studentTwo.getId()).orElseThrow().getActive()).isTrue();

		// 5. Real dashboard metrics & audit logs are populated
		assertThat(adminDashboardService.getOverview().totalUsers()).isGreaterThanOrEqualTo(3);
		assertThat(adminAuditService.getAuditLogs(null, null, 0, 20).totalElements()).isGreaterThan(0);
	}

	@Test
	void notificationTargetUrlValidationRejectsProtocolRelativeAndExternalUrls() {
		// Valid internal paths
		assertThat(notificationService.sanitizeTargetUrl("/notifications")).isEqualTo("/notifications");
		assertThat(notificationService.sanitizeTargetUrl("/workspace/problem-name")).isEqualTo("/workspace/problem-name");
		assertThat(notificationService.sanitizeTargetUrl(" /profile ")).isEqualTo("/profile");

		// Empty / null defaults to /notifications
		assertThat(notificationService.sanitizeTargetUrl(null)).isEqualTo("/notifications");
		assertThat(notificationService.sanitizeTargetUrl("   ")).isEqualTo("/notifications");

		// Protocol-relative & external URLs rejected
		assertThatThrownBy(() -> notificationService.sanitizeTargetUrl("//example.com"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> notificationService.sanitizeTargetUrl(" //example.com"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> notificationService.sanitizeTargetUrl("https://example.com"))
				.isInstanceOf(IllegalArgumentException.class);

		// End-to-end sendTargetedNotification rejects protocol-relative URL cleanly
		assertThatThrownBy(() -> notificationService.sendTargetedNotification(
				admin,
				new AdminSendNotificationRequest(
						"Test",
						"Body",
						NotificationType.GENERAL,
						"ACTIVE_STUDENTS",
						null,
						null,
						" //example.com"
				)
		)).isInstanceOf(IllegalArgumentException.class);
	}

	private User ensureUser(
			String email,
			String username,
			String fullName,
			UserRole role,
			boolean active,
			int xp
	) {
		return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
			User u = new User();
			u.setEmail(email);
			u.setUsername(username);
			u.setFullName(fullName);
			u.setPasswordHash("$2a$10$dummybcryptvaluefortestonly1234567890123456");
			u.setRole(role);
			u.setActive(active);
			u.setTotalXp(xp);
			return userRepository.save(u);
		});
	}
}
