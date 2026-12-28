package com.codearena.controller;

import com.codearena.config.RateLimitProperties;
import com.codearena.dto.AuthResponse;
import com.codearena.dto.UserProfileResponse;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import com.codearena.security.RateLimitingService;
import com.codearena.security.RestAccessDeniedHandler;
import com.codearena.security.RestAuthenticationEntryPoint;
import com.codearena.security.SecurityConfig;
import com.codearena.service.AuthService;
import com.codearena.service.PasswordResetService;
import com.codearena.service.PasswordResetService.ForgotPasswordResult;
import com.codearena.service.RefreshTokenService;
import com.codearena.service.RegistrationOtpService;
import com.codearena.service.RegistrationOtpService.RegistrationOtpResult;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@Import({
		SecurityConfig.class,
		JwtService.class,
		RateLimitProperties.class,
		RateLimitingService.class,
		RestAuthenticationEntryPoint.class,
		RestAccessDeniedHandler.class,
		GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
		"app.jwt.secret=codearena-unit-test-secret-key-at-least-32-bytes",
		"app.jwt.expiration-ms=86400000"
})
class AuthControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private AuthService authService;

	@MockitoBean
	private RefreshTokenService refreshTokenService;

	@MockitoBean
	private PasswordResetService passwordResetService;

	@MockitoBean
	private RegistrationOtpService registrationOtpService;

	@MockitoBean
	private UserRepository userRepository;

	@Test
	void legacyDirectRegisterIsBlockedToEnforceEmailOtpVerification() throws Exception {
		mockMvc.perform(post("/api/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Aryan Singh",
								  "username": "aryan_cs25",
								  "email": "aryan@college.edu",
								  "password": "Password123!"
								}
								"""))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("EMAIL_OTP_REQUIRED"));
	}

	@Test
	void registerOtpFlowReturns202Then201WithJwtAndNeverExposesPasswordHash() throws Exception {
		when(registrationOtpService.requestRegistrationOtp(any())).thenReturn(
				new RegistrationOtpResult("We've sent a verification code to your email address.", "aryan@college.edu", 600, 60)
		);
		UserProfileResponse user = new UserProfileResponse(
				1L, "Aryan Singh", "aryan_cs25", "aryan@college.edu", UserRole.STUDENT, 0, Instant.now()
		);
		when(registrationOtpService.verifyRegistrationOtp("aryan@college.edu", "123456"))
				.thenReturn(new AuthResponse("jwt-token", "Bearer", 900000L, user));
		when(refreshTokenService.issueRefreshCookieForEmail("aryan@college.edu", false))
				.thenReturn(ResponseCookie.from("codearena_refresh_token", "raw-refresh").httpOnly(true).path("/api/auth").build());

		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Aryan Singh",
								  "username": "aryan_cs25",
								  "email": "aryan@college.edu",
								  "password": "Password123!"
								}
								"""))
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.resendCooldownSeconds").value(60));

		mockMvc.perform(post("/api/auth/register/verify-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "email": "aryan@college.edu",
								  "otp": "123456"
								}
								"""))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.accessToken").value("jwt-token"))
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andExpect(jsonPath("$.user.role").value("STUDENT"))
				.andExpect(jsonPath("$.user.passwordHash").doesNotExist());
	}

	@Test
	void registerReturns400OnInvalidInput() throws Exception {
		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "",
								  "username": "x",
								  "email": "bad-email",
								  "password": "123"
								}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"));
	}

	@Test
	void registerReturns409OnDuplicateAccount() throws Exception {
		when(registrationOtpService.requestRegistrationOtp(any()))
				.thenThrow(new DuplicateResourceException("An account with this email already exists."));

		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Aryan Singh",
								  "username": "aryan_cs25",
								  "email": "aryan@college.edu",
								  "password": "Password123!"
								}
								"""))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.message").value("An account with this email already exists."));
	}

	@Test
	void loginReturns401OnInvalidCredentials() throws Exception {
		when(authService.login(any()))
				.thenThrow(new InvalidCredentialsException("Invalid email or password."));

		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "email": "rohan@college.edu",
								  "password": "wrong-password"
								}
								"""))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.message").value("Invalid email or password."));
	}

	@Test
	void registerReturns409WithoutSqlDetailsOnDataIntegrityViolation() throws Exception {
		when(registrationOtpService.requestRegistrationOtp(any()))
				.thenThrow(new DataIntegrityViolationException("Duplicate entry for key 'users.uq_users_email'"));

		mockMvc.perform(post("/api/auth/register/request-otp")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "fullName": "Aryan Singh",
								  "username": "aryan_cs25",
								  "email": "aryan@college.edu",
								  "password": "Password123!"
								}
								"""))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.message").value("An account with this email or username already exists."));
	}

	@Test
	void loginReturns400OnMalformedJsonBody() throws Exception {
		mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{ invalid json"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.message").value("Malformed or unreadable JSON request body."));
	}

	@Test
	void forgotPasswordAndResetPasswordEndpointsValidateAndRespondCleanly() throws Exception {
		when(passwordResetService.requestResetOtp("rohan@college.edu"))
				.thenReturn(new ForgotPasswordResult(
						"If an account exists for that email, we've sent a 6-digit verification code from CodeArena.",
						600,
						60
				));
		when(refreshTokenService.buildClearedRefreshCookie())
				.thenReturn(ResponseCookie.from("codearena_refresh_token", "").httpOnly(true).path("/api/auth").maxAge(0).build());

		mockMvc.perform(post("/api/auth/forgot-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"rohan@college.edu\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.resendCooldownSeconds").value(60));

		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"rohan@college.edu\",\"otp\":\"123\",\"newPassword\":\"short\"}"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/auth/reset-password")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"email\":\"rohan@college.edu\",\"otp\":\"123456\",\"newPassword\":\"NewStrongPass123!\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").exists());
	}
}
