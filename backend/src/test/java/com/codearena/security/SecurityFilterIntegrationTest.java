package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AuthController;
import com.codearena.controller.DatabaseTestController;
import com.codearena.controller.HealthController;
import com.codearena.controller.LeaderboardController;
import com.codearena.controller.ProblemController;
import com.codearena.controller.SubjectController;
import com.codearena.controller.SubmissionController;
import com.codearena.controller.UserController;
import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.SubjectResponse;
import com.codearena.dto.SubmissionHistoryResponse;
import com.codearena.dto.UserProfileResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.service.AuthService;
import com.codearena.service.LeaderboardService;
import com.codearena.service.PasswordResetService;
import com.codearena.service.RegistrationOtpService;
import com.codearena.service.ProblemService;
import com.codearena.service.ProfileStatsService;
import com.codearena.service.RefreshTokenService;
import com.codearena.service.SubjectService;
import com.codearena.service.SubmissionService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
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
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
		HealthController.class,
		DatabaseTestController.class,
		SubjectController.class,
		ProblemController.class,
		SubmissionController.class,
		LeaderboardController.class,
		AuthController.class,
		UserController.class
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
class SecurityFilterIntegrationTest {

	private static final String TEST_SECRET = "codearena-unit-test-secret-key-at-least-32-bytes";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtService jwtService;

	@MockitoBean
	private JdbcTemplate jdbcTemplate;

	@MockitoBean
	private UserRepository userRepository;

	@MockitoBean
	private SubjectService subjectService;

	@MockitoBean
	private ProblemService problemService;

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
	private ProfileStatsService profileStatsService;

	@MockitoBean
	private LeaderboardService leaderboardService;

	@Test
	void publicGetEndpointsRemainAccessibleWithoutToken() throws Exception {
		when(jdbcTemplate.queryForMap("SELECT DATABASE() AS database_name, VERSION() AS server_version"))
				.thenReturn(Map.of("database_name", "codearena_db", "server_version", "8.0.11-TiDB"));
		when(subjectService.getActiveSubjects()).thenReturn(List.of(
				new SubjectResponse(1L, "dsa", "Data Structures & Algorithms", "Core CS", "DSA", 1)
		));
		when(problemService.getPublishedProblemsBySubject("dsa", null)).thenReturn(List.of(
				new ProblemResponse(1L, "two-sum", "Two Sum", Difficulty.EASY, 10, "dsa", "Data Structures & Algorithms")
		));
		when(problemService.getPublishedProblemBySlug("two-sum")).thenReturn(new ProblemDetailResponse(
				1L, "two-sum", "Two Sum", Difficulty.EASY, 10, "dsa", "Data Structures & Algorithms",
				"Statement", "Constraints", "In", "Out", "4 9", "0 1", List.of()
		));

		mockMvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"));

		mockMvc.perform(get("/api/subjects"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].slug").value("dsa"));

		mockMvc.perform(get("/api/subjects/dsa/problems"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].slug").value("two-sum"));

		mockMvc.perform(get("/api/problems/two-sum"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.slug").value("two-sum"));

		when(leaderboardService.getLeaderboard(0, 10)).thenReturn(
				new PagedResponse<>(
						List.of(new LeaderboardEntryResponse(1, "rohan_cs25", "Rohan Sharma", 100, 3)),
						0, 10, 1, 1, false, false
				)
		);
		mockMvc.perform(get("/api/leaderboard"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items[0].username").value("rohan_cs25"));
	}

	@Test
	void dbTestEndpointRequiresAdminRole() throws Exception {
		when(jdbcTemplate.queryForMap("SELECT DATABASE() AS database_name, VERSION() AS server_version"))
				.thenReturn(Map.of("database_name", "codearena_db", "server_version", "8.0.11-TiDB"));

		// Unauthenticated -> 401
		mockMvc.perform(get("/api/db-test"))
				.andExpect(status().isUnauthorized());

		// Authenticated STUDENT -> 403
		User student = new User();
		ReflectionTestUtils.setField(student, "id", 10L);
		student.setEmail("student@college.edu");
		student.setRole(UserRole.STUDENT);
		student.setActive(true);
		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(student));
		mockMvc.perform(get("/api/db-test")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + jwtService.generateToken(student)))
				.andExpect(status().isForbidden());

		// Authenticated ADMIN -> 200
		User admin = new User();
		ReflectionTestUtils.setField(admin, "id", 1L);
		admin.setEmail("admin@college.edu");
		admin.setRole(UserRole.ADMIN);
		admin.setActive(true);
		when(userRepository.findByEmailIgnoreCase("admin@college.edu")).thenReturn(Optional.of(admin));
		mockMvc.perform(get("/api/db-test")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + jwtService.generateToken(admin)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.database_name").value("codearena_db"));
	}

	@Test
	void corsPreflightAllowsConfiguredOriginAndAuthorizationHeader() throws Exception {
		mockMvc.perform(options("/api/subjects")
						.header(HttpHeaders.ORIGIN, "http://localhost:5173")
						.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
						.header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization, Content-Type"))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
	}

	@Test
	void protectedEndpointRejectsMissingMalformedInvalidAndExpiredTokens() throws Exception {
		// Missing token
		mockMvc.perform(get("/api/users/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.error").value("Unauthorized"));

		mockMvc.perform(get("/api/users/me/stats"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		mockMvc.perform(get("/api/users/me/submissions"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		mockMvc.perform(get("/api/users/me/solves"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		// Malformed token
		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer malformed.jwt"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		// Invalid signature token
		JwtService otherKeyService = new JwtService("completely-different-secret-key-at-least-32-bytes", 60_000L);
		String wrongSignatureToken = otherKeyService.generateToken(buildUser());
		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + wrongSignatureToken))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		// Expired token
		String expiredToken = Jwts.builder()
				.subject("rohan@college.edu")
				.claim("uid", 1L)
				.claim("role", "STUDENT")
				.issuedAt(new Date(System.currentTimeMillis() - 120_000L))
				.expiration(new Date(System.currentTimeMillis() - 60_000L))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();

		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));
	}

	@Test
	void protectedEndpointAllowsValidBearerToken() throws Exception {
		User activeUser = buildUser();
		String validToken = jwtService.generateToken(activeUser);
		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(activeUser));
		when(authService.getProfileByEmail("rohan@college.edu")).thenReturn(
				new UserProfileResponse(1L, "Rohan Sharma", "rohan_cs25", "rohan@college.edu", UserRole.STUDENT, 340, Instant.now())
		);

		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value("rohan@college.edu"))
				.andExpect(jsonPath("$.role").value("STUDENT"));
	}

	@Test
	void inactiveAndMissingAccountsAreRejectedWithUniform401WithoutLeakage() throws Exception {
		User deactivatedUser = buildUser();
		deactivatedUser.setActive(false);
		String validTokenForDeactivatedUser = jwtService.generateToken(deactivatedUser);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(deactivatedUser));

		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validTokenForDeactivatedUser))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.error").value("Unauthorized"))
				.andExpect(jsonPath("$.message").value("Authentication required. Please provide a valid Bearer token."));

		mockMvc.perform(post("/api/problems/two-sum/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validTokenForDeactivatedUser)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		User unknownUser = buildUser();
		unknownUser.setEmail("deleted@college.edu");
		String tokenForUnknownUser = jwtService.generateToken(unknownUser);
		when(userRepository.findByEmailIgnoreCase("deleted@college.edu")).thenReturn(Optional.empty());

		mockMvc.perform(get("/api/users/me/stats")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenForUnknownUser))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.message").value("Authentication required. Please provide a valid Bearer token."));
	}

	@Test
	void executionAndSubmissionEndpointsRequireAuthenticationAndBindJwtPrincipal() throws Exception {
		mockMvc.perform(post("/api/problems/two-sum/run")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		mockMvc.perform(post("/api/problems/two-sum/submit")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		mockMvc.perform(get("/api/problems/two-sum/submissions"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));

		User activeUser = buildUser();
		String validToken = jwtService.generateToken(activeUser);
		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(activeUser));
		when(submissionService.runCode(eq("two-sum"), any(), eq("rohan@college.edu")))
				.thenThrow(new ExecutionUnavailableException("Mock mode active."));
		when(submissionService.getProblemSubmissions("two-sum", "rohan@college.edu"))
				.thenReturn(List.of(new SubmissionHistoryResponse(
						1L, "two-sum", "java", SubmissionVerdict.WRONG_ANSWER, 10, 256, 0, Instant.now()
				)));

		mockMvc.perform(post("/api/problems/two-sum/run")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"language":"java","sourceCode":"class Main {}"}
								"""))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.status").value(503));

		mockMvc.perform(get("/api/problems/two-sum/submissions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(1));
	}

	private User buildUser() {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", 1L);
		user.setEmail("rohan@college.edu");
		user.setUsername("rohan_cs25");
		user.setFullName("Rohan Sharma");
		user.setRole(UserRole.STUDENT);
		user.setActive(true);
		return user;
	}
}
