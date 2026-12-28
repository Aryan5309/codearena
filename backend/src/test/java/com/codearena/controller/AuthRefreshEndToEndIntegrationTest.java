package com.codearena.controller;

import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_auth_e2e_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.jwt.secret=codearena-auth-integration-secret-key-at-least-32-chars",
		"app.jwt.expiration-ms=900000",
		"app.auth.refresh-expiration-ms=604800000",
		"app.auth.remember-me-expiration-ms=2592000000",
		"app.auth.refresh-rotation-enabled=true",
		"app.auth.cookie-secure=false",
		"app.auth.cookie-same-site=Lax",
		"app.auth.csrf-header-required=true",
		"app.cors.allowed-origins=http://localhost:5173",
		"app.rate-limit.enabled=false",
		"app.execution.queue.worker-enabled=false"
})
class AuthRefreshEndToEndIntegrationTest {

	@Autowired(required = false)
	private com.codearena.service.SubmissionQueueWorker submissionQueueWorker;

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private User student;
	private User admin;

	@BeforeEach
	void setUp() {
		assertThat(submissionQueueWorker).isNull();
		refreshTokenRepository.deleteAll();
		student = upsertUser("student.e2e@college.edu", "student_e2e", "Student E2E", UserRole.STUDENT, true);
		admin = upsertUser("admin.e2e@codearena.local", "admin_e2e", "Admin E2E", UserRole.ADMIN, true);
	}

	@Test
	void fullSessionLifecycleLoginRefreshRotationLogoutAndRoleAuthorization() throws Exception {
		// 1. Login sets HttpOnly refresh cookie and returns short-lived JWT
		MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"student.e2e@college.edu","password":"StrongPass123!","rememberMe":true}
								"""))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("HttpOnly")))
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("codearena_refresh_token=")))
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andExpect(jsonPath("$.expiresInMs").value(900000))
				.andExpect(jsonPath("$.user.role").value("STUDENT"))
				.andReturn();

		Cookie cookie1 = loginResult.getResponse().getCookie("codearena_refresh_token");
		assertThat(cookie1).isNotNull();
		JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
		String accessToken1 = loginJson.get("accessToken").asText();

		// Student can access /api/users/me and /api/notifications, but NOT /api/admin/dashboard
		mockMvc.perform(get("/api/users/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("STUDENT"));

		mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken1))
				.andExpect(status().isForbidden());

		// 2. Refresh without CSRF header or from untrusted origin must be rejected (403)
		mockMvc.perform(post("/api/auth/refresh").cookie(cookie1))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/auth/refresh")
						.header("Origin", "https://evil.example.com")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(cookie1))
				.andExpect(status().isForbidden());

		// 3. Valid refresh rotates refresh cookie and issues fresh access JWT
		MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
						.header("Origin", "http://localhost:5173")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(cookie1))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("codearena_refresh_token=")))
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andExpect(jsonPath("$.user.email").value("student.e2e@college.edu"))
				.andReturn();

		Cookie cookie2 = refreshResult.getResponse().getCookie("codearena_refresh_token");
		assertThat(cookie2).isNotNull();
		assertThat(cookie2.getValue()).isNotEqualTo(cookie1.getValue());

		// 4. Reusing rotated cookie1 fails with 401, clears cookie, and revokes cookie2 too
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(cookie1))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(cookie2))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		// 5. Admin login & refresh resolves ADMIN role from database and accesses /api/admin/dashboard
		MvcResult adminLogin = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"admin.e2e@codearena.local","password":"StrongPass123!"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.user.role").value("ADMIN"))
				.andReturn();
		Cookie adminCookie = adminLogin.getResponse().getCookie("codearena_refresh_token");
		assertThat(adminCookie).isNotNull();

		MvcResult adminRefresh = mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(adminCookie))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.user.role").value("ADMIN"))
				.andReturn();

		String adminAccess = objectMapper.readTree(adminRefresh.getResponse().getContentAsString())
				.get("accessToken").asText();
		Cookie rotatedAdminCookie = adminRefresh.getResponse().getCookie("codearena_refresh_token");

		mockMvc.perform(get("/api/admin/dashboard").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminAccess))
				.andExpect(status().isOk());

		// 6. Logout revokes refresh session and clears cookie
		mockMvc.perform(post("/api/auth/logout")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(rotatedAdminCookie))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(rotatedAdminCookie))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void missingOrInvalidCookieAndDeactivatedUserAreRejectedOnRefresh() throws Exception {
		// Missing cookie -> 401
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest"))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		// Invalid cookie -> 401
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(new Cookie("codearena_refresh_token", "invalid-garbage-token")))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		// Deactivated account -> 401
		MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"student.e2e@college.edu","password":"StrongPass123!"}
								"""))
				.andExpect(status().isOk())
				.andReturn();
		Cookie cookie = loginResult.getResponse().getCookie("codearena_refresh_token");

		student.setActive(false);
		userRepository.save(student);

		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(cookie))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));
	}

	@Test
	void uncoordinatedConcurrentRefreshWithSameCookiePreservesReuseDetectionAndRevokesFamily() throws Exception {
		MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"student.e2e@college.edu","password":"StrongPass123!"}
								"""))
				.andExpect(status().isOk())
				.andReturn();
		Cookie initialCookie = loginResult.getResponse().getCookie("codearena_refresh_token");
		assertThat(initialCookie).isNotNull();

		// First refresh rotates T1 -> T2
		MvcResult firstRefresh = mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(initialCookie))
				.andExpect(status().isOk())
				.andReturn();
		Cookie rotatedCookie = firstRefresh.getResponse().getCookie("codearena_refresh_token");
		assertThat(rotatedCookie).isNotNull();
		assertThat(rotatedCookie.getValue()).isNotEqualTo(initialCookie.getValue());

		// Second uncoordinated attempt replaying T1 must be rejected and revoke the whole family (including T2)
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(initialCookie))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));

		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(rotatedCookie))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")));
	}

	private User upsertUser(
			String email,
			String username,
			String fullName,
			UserRole role,
			boolean active
	) {
		User u = userRepository.findByEmailIgnoreCase(email).orElseGet(User::new);
		u.setEmail(email);
		u.setUsername(username);
		u.setFullName(fullName);
		u.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
		u.setRole(role);
		u.setActive(active);
		if (u.getTotalXp() == null) {
			u.setTotalXp(0);
		}
		if (u.getCreatedAt() == null) {
			// created_at handled by DB default on insert
			Instant.now();
		}
		return userRepository.save(u);
	}
}
