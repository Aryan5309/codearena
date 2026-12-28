package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AdminAnnouncementController;
import com.codearena.controller.AdminAuditController;
import com.codearena.controller.AdminDashboardController;
import com.codearena.controller.AdminNotificationController;
import com.codearena.controller.AdminProblemController;
import com.codearena.controller.AdminSubjectController;
import com.codearena.controller.AdminSubmissionController;
import com.codearena.controller.AdminUserController;
import com.codearena.controller.AnnouncementController;
import com.codearena.controller.NotificationController;
import com.codearena.dto.AdminDashboardResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.UnreadCountResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.service.AdminAnnouncementService;
import com.codearena.service.AdminAuditService;
import com.codearena.service.AdminDashboardService;
import com.codearena.service.AdminProblemService;
import com.codearena.service.AdminSubjectService;
import com.codearena.service.AdminSubmissionService;
import com.codearena.service.AdminUserService;
import com.codearena.service.NotificationService;
import com.codearena.service.Stage20ProblemBankImportService;
import com.codearena.service.Stage21ProblemBankImportService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
		AdminDashboardController.class,
		AdminSubjectController.class,
		AdminProblemController.class,
		AdminUserController.class,
		AdminSubmissionController.class,
		AdminAnnouncementController.class,
		AdminNotificationController.class,
		AdminAuditController.class,
		NotificationController.class,
		AnnouncementController.class
})
@Import({
		SecurityConfig.class,
		CorsConfig.class,
		JwtService.class,
		RateLimitProperties.class,
		RateLimitingService.class,
		RestAuthenticationEntryPoint.class,
		RestAccessDeniedHandler.class,
		GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
		"app.jwt.secret=codearena-unit-test-secret-key-at-least-32-bytes",
		"app.jwt.expiration-ms=86400000",
		"app.cors.allowed-origins=http://localhost:5173"
})
class AdminSecurityAuthorizationTest {

	private static final String TEST_SECRET = "codearena-unit-test-secret-key-at-least-32-bytes";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtService jwtService;

	@MockitoBean
	private UserRepository userRepository;

	@MockitoBean
	private AdminDashboardService dashboardService;

	@MockitoBean
	private AdminSubjectService subjectService;

	@MockitoBean
	private AdminProblemService problemService;

	@MockitoBean
	private Stage20ProblemBankImportService stage20ProblemBankImportService;

	@MockitoBean
	private Stage21ProblemBankImportService stage21ProblemBankImportService;

	@MockitoBean
	private AdminUserService userService;

	@MockitoBean
	private AdminSubmissionService submissionService;

	@MockitoBean
	private AdminAnnouncementService announcementService;

	@MockitoBean
	private NotificationService notificationService;

	@MockitoBean
	private AdminAuditService auditService;

	@Test
	void unauthenticatedUsersCannotAccessAdminOrNotificationEndpoints() throws Exception {
		mockMvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/admin/subjects").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/admin/problems").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/admin/problems/import-stage20"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/admin/problems/import-stage21"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
	}

	@Test
	void studentRoleIsRejectedFromAllAdminEndpointsWithForbidden() throws Exception {
		User student = buildUser(10L, "student@college.edu", "student_one", UserRole.STUDENT, true);
		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(student));
		String token = jwtService.generateToken(student);

		mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/submissions").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(get("/api/admin/audit-logs").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/api/admin/problems/import-stage20").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/api/admin/problems/import-stage21").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/api/admin/subjects")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"slug\":\"rust\",\"name\":\"Rust\",\"category\":\"Programming\"}"))
				.andExpect(status().isForbidden());
		mockMvc.perform(post("/api/admin/announcements")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"title\":\"Hi\",\"message\":\"Body\",\"type\":\"GENERAL\",\"audience\":\"ALL_USERS\"}"))
				.andExpect(status().isForbidden());
		mockMvc.perform(patch("/api/admin/problems/1/publish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"published\":true}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void jwtClaimSpoofingAdminRoleStillFailsWhenDatabaseUserIsStudent() throws Exception {
		User studentInDb = buildUser(11L, "spoof@college.edu", "spoof_user", UserRole.STUDENT, true);
		when(userRepository.findByEmailIgnoreCase("spoof@college.edu")).thenReturn(Optional.of(studentInDb));

		String spoofedToken = Jwts.builder()
				.subject("spoof@college.edu")
				.claim("uid", 11L)
				.claim("role", "ADMIN")
				.issuedAt(new Date())
				.expiration(new Date(System.currentTimeMillis() + 60000))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();

		mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + spoofedToken))
				.andExpect(status().isForbidden());
	}

	@Test
	void adminRoleCanAccessDashboardAndAdminApis() throws Exception {
		User admin = buildUser(1L, "owner@codearena.local", "owner_admin", UserRole.ADMIN, true);
		when(userRepository.findByEmailIgnoreCase("owner@codearena.local")).thenReturn(Optional.of(admin));
		when(dashboardService.getOverview()).thenReturn(new AdminDashboardResponse(
				10, 9, 11, 10, 9, 25, 12, 180,
				List.of(), List.of(), List.of(), List.of(), List.of()
		));
		when(auditService.getAuditLogs(any(), any(), anyInt(), anyInt()))
				.thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0, false, false));

		String adminToken = jwtService.generateToken(admin);

		mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalUsers").value(10))
				.andExpect(jsonPath("$.publishedProblems").value(10));

		mockMvc.perform(get("/api/admin/audit-logs").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk());
	}

	@Test
	void studentCanAccessOwnNotificationsEndpoint() throws Exception {
		User student = buildUser(10L, "student@college.edu", "student_one", UserRole.STUDENT, true);
		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(student));
		when(notificationService.getUnreadCount(eq("student@college.edu"))).thenReturn(new UnreadCountResponse(3));

		String token = jwtService.generateToken(student);

		mockMvc.perform(get("/api/notifications/unread-count").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.unreadCount").value(3));
	}

	@Test
	void publicUsersCanFetchPublishedAnnouncementsWithoutAuthentication() throws Exception {
		when(announcementService.getPublishedAnnouncements(any(), anyInt(), anyInt()))
				.thenReturn(new PagedResponse<>(List.of(), 0, 15, 0, 0, false, false));

		mockMvc.perform(get("/api/announcements"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items").isArray());
	}

	private User buildUser(Long id, String email, String username, UserRole role, boolean active) {
		User u = new User();
		ReflectionTestUtils.setField(u, "id", id);
		u.setFullName("Test User");
		u.setUsername(username);
		u.setEmail(email);
		u.setPasswordHash("$2a$10$hash");
		u.setRole(role);
		u.setActive(active);
		return u;
	}
}
