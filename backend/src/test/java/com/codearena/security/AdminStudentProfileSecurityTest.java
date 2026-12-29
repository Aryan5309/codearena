package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AdminStudentProfileController;
import com.codearena.dto.AdminStudentProfileDtos.AdminActivityTimelineResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMcqAttemptDetailResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminMockTestsResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminStudentProfileOverviewResponse;
import com.codearena.dto.AdminStudentProfileDtos.AdminXpHistoryResponse;
import com.codearena.dto.DifficultyBreakdownResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.service.AdminStudentProfileService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AdminStudentProfileController.class)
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
class AdminStudentProfileSecurityTest {

	private static final String TEST_SECRET = "codearena-unit-test-secret-key-at-least-32-bytes";
	private static final List<String> ALL_ENDPOINTS = List.of(
			"/api/admin/users/42/profile",
			"/api/admin/users/42/xp-history",
			"/api/admin/users/42/coding-activity",
			"/api/admin/users/42/mcq-history",
			"/api/admin/users/42/mcq-attempts/7",
			"/api/admin/users/42/mock-tests",
			"/api/admin/users/42/subject-progress",
			"/api/admin/users/42/activity"
	);

	@Autowired private MockMvc mockMvc;
	@Autowired private JwtService jwtService;
	@MockitoBean private UserRepository userRepository;
	@MockitoBean private AdminStudentProfileService profileService;

	@Test
	void unauthenticatedUsersGet401OnAllAdminStudentProfileEndpoints() throws Exception {
		for (String path : ALL_ENDPOINTS) {
			mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
		}
	}

	@Test
	void studentRoleGets403OnAllAdminStudentProfileEndpoints() throws Exception {
		User student = buildUser(10L, "student@test.local", "stu1", UserRole.STUDENT);
		when(userRepository.findByEmailIgnoreCase("student@test.local")).thenReturn(Optional.of(student));
		String token = jwtService.generateToken(student);

		for (String path : ALL_ENDPOINTS) {
			mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
					.andExpect(status().isForbidden());
		}
	}

	@Test
	void spoofedAdminClaimStillGets403() throws Exception {
		User student = buildUser(10L, "spoof@test.local", "spoof", UserRole.STUDENT);
		when(userRepository.findByEmailIgnoreCase("spoof@test.local")).thenReturn(Optional.of(student));
		String spoofed = Jwts.builder()
				.subject("spoof@test.local")
				.claim("uid", 10L)
				.claim("role", "ADMIN")
				.issuedAt(new Date())
				.expiration(new Date(System.currentTimeMillis() + 60000))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();

		mockMvc.perform(get("/api/admin/users/42/profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + spoofed))
				.andExpect(status().isForbidden());
	}

	@Test
	void adminGets200AndResponseNeverExposesSecrets() throws Exception {
		User admin = buildUser(1L, "admin@test.local", "admin1", UserRole.ADMIN);
		when(userRepository.findByEmailIgnoreCase("admin@test.local")).thenReturn(Optional.of(admin));
		when(profileService.getOverview(42L)).thenReturn(new AdminStudentProfileOverviewResponse(
				42L, "Asha Student", "asha", "asha@test.local", UserRole.STUDENT, true, "ACTIVE",
				Instant.now(), false, null, null, 120, 3L,
				2, 5, 3, 2, 60.0,
				1, 1, 1, 2, 3, 50.0, 66.7,
				0, false,
				30, 10, 0, 40, 0, 40, 80,
				0, 0, 0.0,
				2, 8,
				new DifficultyBreakdownResponse(1, 1, 0),
				List.of(),
				List.of()
		));
		when(profileService.getXpHistory(eq(42L), anyInt(), anyInt(), any(), any(), any(), any()))
				.thenReturn(new AdminXpHistoryResponse(120, 40, 0, 40, 80, Map.of(), Map.of(), false, List.of(), 0, 20, 0, 0, false, false));
		when(profileService.getCodingActivity(eq(42L), anyInt(), anyInt(), any(), any(), any(), any(), anyBoolean()))
				.thenReturn(new PagedResponse<>(List.of(), 0, 15, 0, 0, false, false));
		when(profileService.getMcqHistory(eq(42L), anyInt(), anyInt(), any(), any(), any()))
				.thenReturn(new PagedResponse<>(List.of(), 0, 15, 0, 0, false, false));
		when(profileService.getMcqAttemptDetail(42L, 7L))
				.thenReturn(new AdminMcqAttemptDetailResponse(
						7L, "QUIZ", "DBMS Quiz", "dbms", "DBMS", "sql", "SQL",
						1, 1, 0, 0, 1, 1, BigDecimal.valueOf(100.0), 5, "COMPLETED",
						false, 12L, Instant.now(), Instant.now(), List.of()
				));
		when(profileService.getMockTests(eq(42L), anyInt(), anyInt()))
				.thenReturn(new AdminMockTestsResponse(false, "Unavailable", List.of(), 0, 15, 0, 0, false, false));
		when(profileService.getSubjectProgress(42L)).thenReturn(List.of());
		when(profileService.getActivityTimeline(eq(42L), anyInt(), anyInt(), any(), any(), any()))
				.thenReturn(new AdminActivityTimelineResponse(List.of(), 0, 20, 0, 0, false, false, 500, false));

		String token = jwtService.generateToken(admin);
		String body = mockMvc.perform(get("/api/admin/users/42/profile")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value("asha@test.local"))
				.andExpect(jsonPath("$.totalXp").value(120))
				.andReturn().getResponse().getContentAsString();

		assertThat(body.toLowerCase())
				.doesNotContain("password")
				.doesNotContain("tokenhash")
				.doesNotContain("refreshtoken")
				.doesNotContain("jwt")
				.doesNotContain("secret")
				.doesNotContain("otp");

		mockMvc.perform(get("/api/admin/users/42/xp-history").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/admin/users/42/coding-activity").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/admin/users/42/mcq-history").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/admin/users/42/mcq-attempts/7").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.answerKeysRedacted").value(false));
		mockMvc.perform(get("/api/admin/users/42/mock-tests").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.available").value(false));
		mockMvc.perform(get("/api/admin/users/42/subject-progress").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/admin/users/42/activity").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk());
	}

	private User buildUser(Long id, String email, String username, UserRole role) {
		User u = new User();
		ReflectionTestUtils.setField(u, "id", id);
		u.setFullName("Test");
		u.setUsername(username);
		u.setEmail(email);
		u.setPasswordHash("$2a$10$verysecret");
		u.setRole(role);
		u.setActive(true);
		return u;
	}
}
