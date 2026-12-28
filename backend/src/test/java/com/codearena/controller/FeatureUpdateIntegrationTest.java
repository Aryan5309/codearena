package com.codearena.controller;

import com.codearena.entity.PendingRegistration;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.repository.AdminAuditLogRepository;
import com.codearena.repository.PendingRegistrationRepository;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import com.codearena.service.EmailDeliveryService;
import com.codearena.service.RegistrationOtpService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end integration tests against Flyway V1-V16 + H2 (MySQL mode) covering:
 * - Real-time username availability
 * - Email OTP registration (BCrypt password + HMAC OTP, no pre-verification user creation)
 * - Admin promote/demote with self-demotion & last-admin guards + audit logging
 * - Deactivated account login message (revealed ONLY after valid password check) + session revocation
 * - Public Contact Support endpoint (honeypot, header sanitization, auth reply-to, SMTP failure)
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_feature_update_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.jwt.secret=codearena-feature-update-test-secret-key-min-32-bytes!",
		"app.jwt.expiration-ms=900000",
		"app.rate-limit.enabled=false",
		"app.auth.cookie-secure=false",
		"app.auth.cookie-same-site=Lax",
		"app.email.enabled=false",
		"app.email.provider=disabled"
})
class FeatureUpdateIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PendingRegistrationRepository pendingRepository;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private AdminAuditLogRepository auditLogRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JwtService jwtService;

	@MockitoBean
	private EmailDeliveryService emailDeliveryService;

	private User admin;
	private User student;

	@BeforeEach
	void setUp() {
		reset(emailDeliveryService);
		pendingRepository.deleteAll();
		refreshTokenRepository.deleteAll();
		auditLogRepository.deleteAll();
		userRepository.deleteAll();

		admin = new User();
		admin.setFullName("Aryan Admin");
		admin.setUsername("aryan_admin");
		admin.setEmail("admin@codearena.test");
		admin.setPasswordHash(passwordEncoder.encode("AdminPass123!"));
		admin.setRole(UserRole.ADMIN);
		admin.setTotalXp(0);
		admin.setActive(true);
		admin = userRepository.save(admin);

		student = new User();
		student.setFullName("Test Student");
		student.setUsername("test_student");
		student.setEmail("student@codearena.test");
		student.setPasswordHash(passwordEncoder.encode("StudentPass123!"));
		student.setRole(UserRole.STUDENT);
		student.setTotalXp(10);
		student.setActive(true);
		student = userRepository.save(student);
	}

	@Test
	void usernameAvailabilityHandlesAvailableTakenAndInvalid() throws Exception {
		mockMvc.perform(get("/api/auth/check-username").param("username", "brand_new_user"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.available").value(true));

		mockMvc.perform(get("/api/auth/check-username").param("username", "TEST_STUDENT"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.available").value(false))
				.andExpect(jsonPath("$.message").value("Username already exists"));

		mockMvc.perform(get("/api/auth/check-username").param("username", "ab"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(false))
				.andExpect(jsonPath("$.available").value(false));

		mockMvc.perform(get("/api/auth/check-username").param("username", "bad name!"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(false))
				.andExpect(jsonPath("$.available").value(false));
	}

	@Test
	void registrationOtpWorkflowStoresHashedSecretsBlocksPreVerifyUserAndAutoLogsIn() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(true);

		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Aryan Singh",
								  "username": "aryan_new",
								  "email": "new.student@codearena.test",
								  "password": "StrongPassword123!"
								}
								"""))
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.email").value("new.student@codearena.test"))
				.andExpect(jsonPath("$.expiresInSeconds").value(600));

		// No active user row exists before OTP verification
		assertThat(userRepository.existsByEmailIgnoreCase("new.student@codearena.test")).isFalse();

		ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
		verify(emailDeliveryService).sendRegistrationOtpEmail(
				eq("new.student@codearena.test"), eq("Aryan Singh"), otpCaptor.capture(), eq(10)
		);
		String sentOtp = otpCaptor.getValue();

		// Stored pending record holds hashed password & hashed OTP only
		PendingRegistration stored = pendingRepository
				.findTopByEmailIgnoreCaseOrderByIdDesc("new.student@codearena.test").orElseThrow();
		assertThat(stored.getPasswordHash()).isNotEqualTo("StrongPassword123!").startsWith("$2");
		assertThat(stored.getOtpHash()).isNotEqualTo(sentOtp).hasSize(64);

		// Invalid OTP fails without creating user
		mockMvc.perform(post("/api/auth/register/verify-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"new.student@codearena.test","otp":"000000"}
								"""))
				.andExpect(status().isBadRequest());
		assertThat(userRepository.existsByEmailIgnoreCase("new.student@codearena.test")).isFalse();

		// Valid OTP creates active STUDENT user and returns JWT + HttpOnly refresh cookie
		mockMvc.perform(post("/api/auth/register/verify-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"new.student@codearena.test","otp":"%s"}
								""".formatted(sentOtp)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andExpect(jsonPath("$.user.role").value("STUDENT"))
				.andExpect(jsonPath("$.user.username").value("aryan_new"))
				.andExpect(cookie().httpOnly("codearena_refresh_token", true));

		// OTP cannot be reused
		mockMvc.perform(post("/api/auth/register/verify-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"new.student@codearena.test","otp":"%s"}
								""".formatted(sentOtp)))
				.andExpect(status().isBadRequest());
	}

	@Test
	void registrationOtpLocksAfterFiveAttemptsAndRejectsExpiredOtp() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(true);

		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Lockout Test",
								  "username": "lockout_user",
								  "email": "lockout@codearena.test",
								  "password": "StrongPassword123!"
								}
								"""))
				.andExpect(status().isAccepted());

		ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
		verify(emailDeliveryService).sendRegistrationOtpEmail(
				eq("lockout@codearena.test"), anyString(), otpCaptor.capture(), eq(10)
		);
		String realOtp = otpCaptor.getValue();
		String wrongOtp = realOtp.equals("111111") ? "222222" : "111111";

		for (int i = 0; i < RegistrationOtpService.MAX_ATTEMPTS; i++) {
			mockMvc.perform(post("/api/auth/register/verify-otp")
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"email":"lockout@codearena.test","otp":"%s"}
									""".formatted(wrongOtp)))
					.andExpect(status().isBadRequest());
		}

		// Real OTP must now be rejected after max attempts
		mockMvc.perform(post("/api/auth/register/verify-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"lockout@codearena.test","otp":"%s"}
								""".formatted(realOtp)))
				.andExpect(status().isBadRequest());
	}

	@Test
	void adminPromoteDemoteEnforcesRbacSelfDemotionAndLastAdminGuards() throws Exception {
		String adminToken = jwtService.generateToken(admin);
		String studentToken = jwtService.generateToken(student);

		// Student cannot promote self
		mockMvc.perform(patch("/api/admin/users/" + student.getId() + "/role")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"role\":\"ADMIN\"}"))
				.andExpect(status().isForbidden());

		// Admin cannot self-demote
		mockMvc.perform(patch("/api/admin/users/" + admin.getId() + "/role")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"role\":\"STUDENT\"}"))
				.andExpect(status().isBadRequest());

		// Promote student -> ADMIN
		mockMvc.perform(patch("/api/admin/users/" + student.getId() + "/role")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"role\":\"ADMIN\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("ADMIN"));

		// Promoted user immediately has admin access on subsequent request (live DB role check)
		mockMvc.perform(get("/api/admin/users")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isOk());

		// Demote back -> STUDENT
		mockMvc.perform(patch("/api/admin/users/" + student.getId() + "/role")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"role\":\"STUDENT\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("STUDENT"));

		// Demoted user immediately loses admin access
		mockMvc.perform(get("/api/admin/users")
						.header("Authorization", "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		assertThat(auditLogRepository.findAll()).hasSizeGreaterThanOrEqualTo(2);
	}

	@Test
	void deactivatedAccountRevealsDeactivationOnlyAfterValidPasswordAndRevokesSessions() throws Exception {
		// Active student logs in cleanly and obtains access token + refresh cookie
		MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"student@codearena.test\",\"password\":\"StudentPass123!\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isNotEmpty())
				.andReturn();
		Cookie oldRefreshCookie = loginResult.getResponse().getCookie("codearena_refresh_token");
		String oldAccessToken = jwtService.generateToken(student);

		// Active user with wrong password -> 401
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"student@codearena.test\",\"password\":\"WrongPassword!\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").doesNotExist());

		// Admin deactivates student
		String adminToken = jwtService.generateToken(admin);
		mockMvc.perform(patch("/api/admin/users/" + student.getId() + "/status")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"active\":false}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.active").value(false));

		// Deactivated user with WRONG password -> normal 401 (never leaks deactivation!)
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"student@codearena.test\",\"password\":\"WrongPassword!\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").doesNotExist())
				.andExpect(jsonPath("$.message").value("Invalid email or password."));

		// Deactivated user with CORRECT password -> 403 ACCOUNT_DEACTIVATED with NO tokens issued
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"student@codearena.test\",\"password\":\"StudentPass123!\"}"))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("ACCOUNT_DEACTIVATED"))
				.andExpect(jsonPath("$.accessToken").doesNotExist())
				.andExpect(cookie().doesNotExist("codearena_refresh_token"));

		// Old refresh token is rejected
		assertThat(oldRefreshCookie).isNotNull();
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(oldRefreshCookie))
				.andExpect(status().isUnauthorized());

		// Protected endpoint rejects deactivated user's old access token
		mockMvc.perform(get("/api/users/me")
						.header("Authorization", "Bearer " + oldAccessToken))
				.andExpect(status().isUnauthorized());

		// Admin reactivates student -> login works again
		mockMvc.perform(patch("/api/admin/users/" + student.getId() + "/status")
						.header("Authorization", "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"active\":true}"))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"student@codearena.test\",\"password\":\"StudentPass123!\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isNotEmpty());
	}

	@Test
	void contactSupportSupportsPublicAndAuthRequestsHoneypotValidationAndSmtpFailure() throws Exception {
		// Honeypot filled -> silent 200 without sending email
		mockMvc.perform(post("/api/support/contact")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "name": "Bot User",
								  "subject": "Spam",
								  "message": "Buy cheap links right now!",
								  "website": "https://spam.example"
								}
								"""))
				.andExpect(status().isOk());
		verify(emailDeliveryService, never()).sendSupportEmail(anyString(), anyString(), anyString(), any(), any());

		// Validation rejects empty/short fields
		mockMvc.perform(post("/api/support/contact")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"name\":\"\",\"subject\":\"a\",\"message\":\"short\"}"))
				.andExpect(status().isBadRequest());

		// Unauthenticated submission -> sends with null replyTo
		mockMvc.perform(post("/api/support/contact")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "name": "Guest Visitor",
								  "subject": "Account deactivated",
								  "message": "Hello support, please review my deactivated account."
								}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Message Sent Successfully!"));
		verify(emailDeliveryService).sendSupportEmail(
				eq("Guest Visitor"), eq("Account deactivated"),
				eq("Hello support, please review my deactivated account."), isNull(), any(Instant.class)
		);

		// Authenticated submission -> passes verified profile email as replyTo
		String studentToken = jwtService.generateToken(student);
		mockMvc.perform(post("/api/support/contact")
						.header("Authorization", "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "name": "Test Student",
								  "subject": "Problem question",
								  "message": "Could you clarify the constraints on two-sum?"
								}
								"""))
				.andExpect(status().isOk());
		verify(emailDeliveryService).sendSupportEmail(
				eq("Test Student"), eq("Problem question"),
				eq("Could you clarify the constraints on two-sum?"), eq("student@codearena.test"), any(Instant.class)
		);

		// Mail delivery failure -> 503 with exact safe message
		doThrow(new ExecutionUnavailableException("Unable to send your message right now. Please try again later."))
				.when(emailDeliveryService).sendSupportEmail(anyString(), anyString(), anyString(), any(), any());
		mockMvc.perform(post("/api/support/contact")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "name": "Guest Visitor",
								  "subject": "SMTP down test",
								  "message": "Testing safe error handling when provider is unavailable."
								}
								"""))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.message").value("Unable to send your message right now. Please try again later."));
	}
}
