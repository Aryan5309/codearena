package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AuthController;
import com.codearena.controller.SubjectController;
import com.codearena.controller.SubmissionController;
import com.codearena.dto.AuthResponse;
import com.codearena.dto.RunCodeResponse;
import com.codearena.dto.SubjectResponse;
import com.codearena.dto.SubmissionJobResponse;
import com.codearena.dto.UserProfileResponse;
import com.codearena.entity.SubmissionJobStatus;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.service.AuthService;
import com.codearena.service.PasswordResetService;
import com.codearena.service.RegistrationOtpService;
import com.codearena.service.RegistrationOtpService.RegistrationOtpResult;
import com.codearena.service.RefreshTokenService;
import com.codearena.service.SubjectService;
import com.codearena.service.SubmissionService;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
		AuthController.class,
		SubmissionController.class,
		SubjectController.class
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
		"app.cors.allowed-origins=http://localhost:5173",
		"app.rate-limit.enabled=true",
		"app.rate-limit.trust-forwarded-headers=false",
		"app.rate-limit.login.capacity=2",
		"app.rate-limit.login.refill-tokens=2",
		"app.rate-limit.login.refill-period-seconds=60",
		"app.rate-limit.register.capacity=2",
		"app.rate-limit.register.refill-tokens=2",
		"app.rate-limit.register.refill-period-seconds=300",
		"app.rate-limit.run.capacity=3",
		"app.rate-limit.run.refill-tokens=3",
		"app.rate-limit.run.refill-period-seconds=60",
		"app.rate-limit.submit.capacity=2",
		"app.rate-limit.submit.refill-tokens=2",
		"app.rate-limit.submit.refill-period-seconds=60"
})
class RateLimitIntegrationTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtService jwtService;

	@Autowired
	private RateLimitProperties rateLimitProperties;

	@MockitoBean
	private AuthService authService;

	@MockitoBean
	private RefreshTokenService refreshTokenService;

	@MockitoBean
	private PasswordResetService passwordResetService;

	@MockitoBean
	private RegistrationOtpService registrationOtpService;

	@MockitoBean
	private SubmissionService submissionService;

	@MockitoBean
	private SubjectService subjectService;

	@MockitoBean
	private UserRepository userRepository;

	@BeforeEach
	void resetDefaultProxyTrust() {
		rateLimitProperties.setTrustForwardedHeaders(false);
		rateLimitProperties.setForwardedHeaderName("X-Forwarded-For");
		rateLimitProperties.setTrustedProxies(List.of());
		when(refreshTokenService.issueRefreshCookieForEmail(any(), any(Boolean.class)))
				.thenReturn(ResponseCookie.from("codearena_refresh_token", "mock").httpOnly(true).path("/api/auth").build());
	}

	@Test
	void loginRateLimitReturns429WithRetryAfterWithoutBlockingOtherIpsOrRegistration() throws Exception {
		UserProfileResponse user = new UserProfileResponse(
				1L, "Rohan Sharma", "rohan_cs25", "rohan@college.edu", UserRole.STUDENT, 0, Instant.now()
		);
		when(authService.login(any())).thenReturn(new AuthResponse("jwt", "Bearer", 86400000L, user));
		when(authService.register(any())).thenReturn(new AuthResponse("jwt", "Bearer", 86400000L, user));

		String loginIp = "10.0.1.10";
		for (int i = 0; i < 2; i++) {
			mockMvc.perform(post("/api/auth/login")
							.with(req -> {
								req.setRemoteAddr(loginIp);
								return req;
							})
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"email":"rohan@college.edu","password":"Password123!"}
									"""))
					.andExpect(status().isOk());
		}

		// 3rd attempt from same IP must fail with 429 + Retry-After
		mockMvc.perform(post("/api/auth/login")
						.with(req -> {
							req.setRemoteAddr(loginIp);
							return req;
						})
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"rohan@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(header().string("X-RateLimit-Remaining", "0"))
				.andExpect(jsonPath("$.status").value(429))
				.andExpect(jsonPath("$.error").value("Too Many Requests"))
				.andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Too many login attempts.")));

		// Unrelated IP must not be blocked from logging in
		mockMvc.perform(post("/api/auth/login")
						.with(req -> {
							req.setRemoteAddr("10.0.1.11");
							return req;
						})
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"other@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isOk());

		// Same IP still has independent registration bucket
		when(registrationOtpService.requestRegistrationOtp(any()))
				.thenReturn(new RegistrationOtpResult("Sent", "new@college.edu", 600, 60));
		mockMvc.perform(post("/api/auth/register/request-otp")
						.with(req -> {
							req.setRemoteAddr(loginIp);
							return req;
						})
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"fullName":"Aryan","username":"aryan_new","email":"new@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isAccepted());
	}

	@Test
	void registrationRateLimitReturns429AndIgnoresUntrustedForwardedHeadersByDefault() throws Exception {
		when(registrationOtpService.requestRegistrationOtp(any()))
				.thenReturn(new RegistrationOtpResult("Sent", "ananya@college.edu", 600, 60));

		String attackerRemoteAddr = "10.0.2.20";
		for (int i = 0; i < 2; i++) {
			final int idx = i;
			mockMvc.perform(post("/api/auth/register/request-otp")
							.with(req -> {
								req.setRemoteAddr(attackerRemoteAddr);
								return req;
							})
							// Spoofed header must be ignored when trustForwardedHeaders=false
							.header("X-Forwarded-For", "198.51.100." + idx)
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"fullName":"Ananya","username":"ananya_v","email":"ananya@college.edu","password":"Password123!"}
									"""))
					.andExpect(status().isAccepted());
		}

		// Even with a brand new spoofed X-Forwarded-For IP, the 3rd attempt is blocked
		mockMvc.perform(post("/api/auth/register/request-otp")
						.with(req -> {
							req.setRemoteAddr(attackerRemoteAddr);
							return req;
						})
						.header("X-Forwarded-For", "203.0.113.99")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"fullName":"Ananya","username":"ananya_v2","email":"ananya2@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.status").value(429))
				.andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Too many registration attempts.")));
	}

	@Test
	void trustedForwardedHeaderResolvesClientIpWhenExplicitlyEnabled() throws Exception {
		rateLimitProperties.setTrustForwardedHeaders(true);
		rateLimitProperties.setForwardedHeaderName("X-Forwarded-For");
		rateLimitProperties.setTrustedProxies(List.of("10.0.9.1"));
		UserProfileResponse user = new UserProfileResponse(
				3L, "Kabir", "kabir_1", "kabir@college.edu", UserRole.STUDENT, 0, Instant.now()
		);
		when(authService.login(any())).thenReturn(new AuthResponse("jwt", "Bearer", 86400000L, user));

		String trustedProxyAddr = "10.0.9.1";
		for (int i = 0; i < 2; i++) {
			mockMvc.perform(post("/api/auth/login")
							.with(req -> {
								req.setRemoteAddr(trustedProxyAddr);
								return req;
							})
							// Leftmost spoofed IP changes every call; right-to-left resolves 198.51.100.77
							.header("X-Forwarded-For", "203.0.113." + (i + 1) + ", 198.51.100.77, 10.0.9.1")
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"email":"kabir@college.edu","password":"Password123!"}
									"""))
					.andExpect(status().isOk());
		}

		// Same real client IP triggers 429 even with a brand new spoofed leftmost address
		mockMvc.perform(post("/api/auth/login")
						.with(req -> {
							req.setRemoteAddr(trustedProxyAddr);
							return req;
						})
						.header("X-Forwarded-For", "203.0.113.250, 198.51.100.77, 10.0.9.1")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"kabir@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isTooManyRequests());

		// Different client behind same trusted proxy passes
		mockMvc.perform(post("/api/auth/login")
						.with(req -> {
							req.setRemoteAddr(trustedProxyAddr);
							return req;
						})
						.header("X-Forwarded-For", "198.51.100.88, 10.0.9.1")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"other@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isOk());

		// Untrusted remote address cannot bypass limits by spoofing headers
		String untrustedAddr = "192.0.2.50";
		for (int i = 0; i < 2; i++) {
			mockMvc.perform(post("/api/auth/login")
							.with(req -> {
								req.setRemoteAddr(untrustedAddr);
								return req;
							})
							.header("X-Forwarded-For", "198.51.100." + (10 + i))
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"email":"attacker@college.edu","password":"Password123!"}
									"""))
					.andExpect(status().isOk());
		}
		mockMvc.perform(post("/api/auth/login")
						.with(req -> {
							req.setRemoteAddr(untrustedAddr);
							return req;
						})
						.header("X-Forwarded-For", "198.51.100.99")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"email":"attacker@college.edu","password":"Password123!"}
								"""))
				.andExpect(status().isTooManyRequests());
	}

	@Test
	void runAndSubmitHaveIndependentPerUserLimitsAndNeverBlockOtherUsers() throws Exception {
		User alice = buildStudent(10L, "alice@college.edu");
		User bob = buildStudent(11L, "bob@college.edu");
		String aliceToken = jwtService.generateToken(alice);
		String bobToken = jwtService.generateToken(bob);

		when(userRepository.findByEmailIgnoreCase("alice@college.edu")).thenReturn(Optional.of(alice));
		when(userRepository.findByEmailIgnoreCase("bob@college.edu")).thenReturn(Optional.of(bob));
		when(submissionService.runCode(eq("two-sum"), any(), any()))
				.thenReturn(new RunCodeResponse("two-sum", "java", SubmissionVerdict.ACCEPTED, 1, 1, 10, 512, null, List.of()));
		when(submissionService.enqueueSubmission(eq("two-sum"), any(), any(), any()))
				.thenReturn(new SubmissionJobResponse(
						1L, null, "two-sum", "java", SubmissionJobStatus.QUEUED, null,
						null, null, null, null, null, 0, false, null, null, null,
						1L, 0, 3, null, Instant.now(), null, null
				));
		when(subjectService.getActiveSubjects()).thenReturn(List.of(
				new SubjectResponse(1L, "dsa", "DSA", "Core CS", "DSA", 1)
		));

		String sharedCampusIp = "172.16.0.5";

		// Alice exhausts her RUN limit (3)
		for (int i = 0; i < 3; i++) {
			mockMvc.perform(post("/api/problems/two-sum/run")
							.with(req -> {
								req.setRemoteAddr(sharedCampusIp);
								return req;
							})
							.header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"language":"java","sourceCode":"class Main {}"}
									"""))
					.andExpect(status().isOk());
		}

		// 4th RUN by Alice returns 429
		mockMvc.perform(post("/api/problems/two-sum/run")
						.with(req -> {
							req.setRemoteAddr(sharedCampusIp);
							return req;
						})
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(header().string("Retry-After", org.hamcrest.Matchers.matchesPattern("\\d+")))
				.andExpect(jsonPath("$.status").value(429))
				.andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Too many code run requests.")));

		// Bob on the exact same campus IP still runs code unhindered
		mockMvc.perform(post("/api/problems/two-sum/run")
						.with(req -> {
							req.setRemoteAddr(sharedCampusIp);
							return req;
						})
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isOk());

		// Alice still has her separate SUBMIT limit (2)
		for (int i = 0; i < 2; i++) {
			mockMvc.perform(post("/api/problems/two-sum/submit")
							.with(req -> {
								req.setRemoteAddr(sharedCampusIp);
								return req;
							})
							.header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
							.contentType(MediaType.APPLICATION_JSON)
							.content("""
									{"language":"java","sourceCode":"class Main {}"}
									"""))
					.andExpect(status().isAccepted());
		}

		// 3rd SUBMIT by Alice returns 429
		mockMvc.perform(post("/api/problems/two-sum/submit")
						.with(req -> {
							req.setRemoteAddr(sharedCampusIp);
							return req;
						})
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.status").value(429))
				.andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Too many solution submissions.")));

		// Public GET catalog endpoints remain unaffected
		mockMvc.perform(get("/api/subjects")
						.with(req -> {
							req.setRemoteAddr(sharedCampusIp);
							return req;
						}))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].slug", org.hamcrest.Matchers.is("dsa")))
				.andExpect(jsonPath("$.length()", greaterThanOrEqualTo(1)));
	}

	private User buildStudent(Long id, String email) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setFullName("Student " + id);
		user.setUsername("student_" + id);
		user.setEmail(email);
		user.setRole(UserRole.STUDENT);
		user.setActive(true);
		return user;
	}
}
