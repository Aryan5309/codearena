package com.codearena.controller;

import com.codearena.entity.PasswordResetOtp;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.PasswordResetOtpRepository;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.EmailDeliveryService;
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
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_otp_reset_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.jwt.secret=codearena-otp-integration-secret-key-at-least-32-chars",
		"app.rate-limit.enabled=false",
		"app.execution.queue.worker-enabled=false",
		"app.auth.cookie-secure=false"
})
class PasswordResetOtpIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordResetOtpRepository otpRepository;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@MockitoBean
	private EmailDeliveryService emailDeliveryService;

	private User student;

	@BeforeEach
	void setUp() {
		reset(emailDeliveryService);
		otpRepository.deleteAll();
		refreshTokenRepository.deleteAll();
		student = userRepository.findByEmailIgnoreCase("otp.student@college.edu").orElseGet(User::new);
		student.setEmail("otp.student@college.edu");
		student.setUsername("otp_student");
		student.setFullName("OTP Student");
		student.setPasswordHash(passwordEncoder.encode("OldPassword123!"));
		student.setRole(UserRole.STUDENT);
		student.setActive(true);
		if (student.getTotalXp() == null) {
			student.setTotalXp(0);
		}
		student = userRepository.save(student);
	}

	@Test
	void fullOtpPasswordResetUpdatesPasswordRevokesSessionsAndPreventsReuse() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(true);

		// Log in first so an active refresh session exists
		MvcResult loginBefore = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\",\"password\":\"OldPassword123!\"}"))
				.andExpect(status().isOk())
				.andReturn();
		Cookie oldRefreshCookie = loginBefore.getResponse().getCookie("codearena_refresh_token");
		assertThat(oldRefreshCookie).isNotNull();

		// Request OTP -> sends email & stores hashed OTP only
		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.expiresInSeconds").value(600));

		ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
		verify(emailDeliveryService).sendPasswordResetOtpEmail(
				eq("otp.student@college.edu"),
				eq("OTP Student"),
				otpCaptor.capture(),
				eq(10)
		);
		String sentOtp = otpCaptor.getValue();
		assertThat(sentOtp).matches("\\d{6}");

		PasswordResetOtp stored = otpRepository.findTopByUserIdOrderByIdDesc(student.getId()).orElseThrow();
		assertThat(stored.getOtpHash()).hasSize(64).isNotEqualTo(sentOtp);

		// Second immediate request within cooldown does NOT send a duplicate email
		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\"}"))
				.andExpect(status().isOk());
		verify(emailDeliveryService).sendPasswordResetOtpEmail(anyString(), anyString(), anyString(), anyInt());

		// Reset password with valid OTP succeeds
		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"otp.student@college.edu","otp":"%s","newPassword":"BrandNewPassword456!"}
								""".formatted(sentOtp)))
				.andExpect(status().isOk());

		// Replaying the same OTP fails
		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"otp.student@college.edu","otp":"%s","newPassword":"AnotherPassword789!"}
								""".formatted(sentOtp)))
				.andExpect(status().isBadRequest());

		// Old refresh session is revoked
		mockMvc.perform(post("/api/auth/refresh")
						.header("X-Requested-With", "XMLHttpRequest")
						.cookie(oldRefreshCookie))
				.andExpect(status().isUnauthorized());

		// Old password fails; new password logs in
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\",\"password\":\"OldPassword123!\"}"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\",\"password\":\"BrandNewPassword456!\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isNotEmpty());
	}

	@Test
	void fiveWrongOtpAttemptsInvalidateCodeAndBlockValidOtp() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(true);

		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\"}"))
				.andExpect(status().isOk());

		ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
		verify(emailDeliveryService).sendPasswordResetOtpEmail(
				eq("otp.student@college.edu"),
				anyString(),
				otpCaptor.capture(),
				eq(10)
		);
		String realOtp = otpCaptor.getValue();
		String wrongOtp = realOtp.equals("000000") ? "111111" : "000000";

		for (int i = 0; i < 5; i++) {
			mockMvc.perform(post("/api/auth/reset-password")
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"email":"otp.student@college.edu","otp":"%s","newPassword":"BrandNewPassword456!"}
									""".formatted(wrongOtp)))
					.andExpect(status().isBadRequest());
		}

		// Even the real OTP is now rejected because max attempts invalidated it
		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"otp.student@college.edu","otp":"%s","newPassword":"BrandNewPassword456!"}
								""".formatted(realOtp)))
				.andExpect(status().isBadRequest());
	}

	@Test
	void unknownEmailReturnsGeneric200WithoutEnumerationAndUnconfiguredEmailReturns503() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(false);
		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\"}"))
				.andExpect(status().isServiceUnavailable());

		when(emailDeliveryService.isEnabled()).thenReturn(true);
		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"nobody@college.edu\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").value(
						"If an active account exists for that email address, we've sent a 6-digit verification code from CodeArena."
				));
		verify(emailDeliveryService, never()).sendPasswordResetOtpEmail(anyString(), anyString(), anyString(), anyInt());
	}

	@Test
	void expiredOtpIsRejectedCleanly() throws Exception {
		when(emailDeliveryService.isEnabled()).thenReturn(true);

		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"otp.student@college.edu\"}"))
				.andExpect(status().isOk());

		ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
		verify(emailDeliveryService).sendPasswordResetOtpEmail(
				eq("otp.student@college.edu"), anyString(), otpCaptor.capture(), eq(10)
		);
		String sentOtp = otpCaptor.getValue();

		PasswordResetOtp stored = otpRepository.findTopByUserIdOrderByIdDesc(student.getId()).orElseThrow();
		stored.setExpiresAt(Instant.now().minusSeconds(30));
		otpRepository.save(stored);

		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"otp.student@college.edu","otp":"%s","newPassword":"BrandNewPassword456!"}
								""".formatted(sentOtp)))
				.andExpect(status().isBadRequest());
	}
}
