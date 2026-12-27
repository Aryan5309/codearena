package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AdminSqlChallengeController;
import com.codearena.controller.SqlChallengeController;
import com.codearena.dto.AdminSqlChallengeDetailResponse;
import com.codearena.dto.AdminSqlTestCaseResponse;
import com.codearena.dto.AdminSqlValidationResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.SqlChallengeDetailResponse;
import com.codearena.dto.SqlProgressResponse;
import com.codearena.dto.SqlSampleTestCaseResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.UserRepository;
import com.codearena.service.sql.AdminSqlChallengeService;
import com.codearena.service.sql.SqlChallengeService;
import com.codearena.service.sql.SqlContentPackImportService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
		SqlChallengeController.class,
		AdminSqlChallengeController.class
})
@Import({
		SecurityConfig.class,
		CorsConfig.class,
		JwtService.class,
		RateLimitingService.class,
		RateLimitProperties.class,
		RestAuthenticationEntryPoint.class,
		RestAccessDeniedHandler.class,
		GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
		"app.jwt.secret=stage19-sql-security-test-secret-key-at-least-32-chars",
		"app.jwt.expiration-ms=900000",
		"app.cors.allowed-origins=http://localhost:5173",
		"app.rate-limit.enabled=false",
		"app.sql-runner.enabled=false"
})
class Stage19SqlSecurityAuthorizationTest {

	private static final String TEST_SECRET = "stage19-sql-security-test-secret-key-at-least-32-chars";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private SqlChallengeService sqlChallengeService;

	@MockitoBean
	private AdminSqlChallengeService adminSqlChallengeService;

	@MockitoBean
	private SqlContentPackImportService contentPackImportService;

	@MockitoBean
	private UserRepository userRepository;

	@Test
	void unauthenticatedRequestsReturn401() throws Exception {
		mockMvc.perform(get("/api/sql/challenges")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/sql/challenges/select-all")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/sql/progress")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/sql/challenges")).andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/admin/sql/challenges/import-stage19-4")).andExpect(status().isUnauthorized());
	}

	@Test
	void studentBlockedFromAllAdminSqlEndpointsWith403() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);

		mockMvc.perform(get("/api/admin/sql/challenges")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/admin/sql/challenges/import-stage19-4")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(get("/api/admin/sql/challenges/1")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/admin/sql/challenges")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectId":6,"slug":"select-all","title":"Select All","difficulty":"EASY","statement":"Select rows","challengeMode":"QUERY","schemaSql":"CREATE TABLE t(id INT);","xpReward":15}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(put("/api/admin/sql/challenges/1")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectId":6,"slug":"select-all","title":"Select All","difficulty":"EASY","statement":"Select rows","challengeMode":"QUERY","schemaSql":"CREATE TABLE t(id INT);","xpReward":15}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/api/admin/sql/challenges/1/publish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"published":true}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(delete("/api/admin/sql/challenges/1/test-cases/2")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/admin/sql/challenges/1/validate")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"referenceQuery":"SELECT 1;"}
								"""))
				.andExpect(status().isForbidden());
	}

	@Test
	void studentChallengeDetailNeverExposesAdminDatasetsOrHiddenCases() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);
		when(sqlChallengeService.getPublishedChallenge("student@codearena.edu", "select-all"))
				.thenReturn(new SqlChallengeDetailResponse(
						1L, "select-all", "Select All Employees",
						6L, "dbms", "DBMS", 12L, "sql", "SQL",
						Difficulty.EASY, SqlChallengeMode.QUERY,
						"Return all employees.", "{\"tables\":[]}",
						"SELECT * FROM employees;",
						false, false, 2000, 500, 15, false,
						List.of(new SqlSampleTestCaseResponse(
								10L, "Sample 1", 0, "{\"columns\":[\"id\"],\"rows\":[[1]]}"
						))
				));

		mockMvc.perform(get("/api/sql/challenges/select-all")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.slug").value("select-all"))
				.andExpect(jsonPath("$.schemaSql").doesNotExist())
				.andExpect(jsonPath("$.explanation").doesNotExist())
				.andExpect(jsonPath("$.sampleTestCases[0].seedSql").doesNotExist())
				.andExpect(jsonPath("$.sampleTestCases[0].verificationQuery").doesNotExist());
	}

	@Test
	void disabledRunnerReturns503ForRunAndSubmitAndValidatesBlankQuery() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);
		doThrow(new ExecutionUnavailableException("SQL execution sandbox is currently disabled."))
				.when(sqlChallengeService).ensureExecutionEnabled("student@codearena.edu", "select-all");

		mockMvc.perform(post("/api/sql/challenges/select-all/run")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"query":"SELECT 1;"}
								"""))
				.andExpect(status().isServiceUnavailable());

		mockMvc.perform(post("/api/sql/challenges/select-all/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"query":"SELECT 1;"}
								"""))
				.andExpect(status().isServiceUnavailable());

		mockMvc.perform(post("/api/sql/challenges/select-all/run")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"query":"   "}
								"""))
				.andExpect(status().isBadRequest());
	}

	@Test
	void studentProgressAndMissingChallengeBehaveProperly() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);
		when(sqlChallengeService.getMyProgress("student@codearena.edu"))
				.thenReturn(new SqlProgressResponse(30, 2, 4, 2, 50.0));
		when(sqlChallengeService.getPublishedChallenge("student@codearena.edu", "missing"))
				.thenThrow(new ResourceNotFoundException("SQL challenge not found: missing"));

		mockMvc.perform(get("/api/sql/progress")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.sqlXp").value(30))
				.andExpect(jsonPath("$.sqlSolvedCount").value(2));

		mockMvc.perform(get("/api/sql/challenges/missing")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isNotFound());
	}

	@Test
	void adminCanAccessSqlChallengeManagementEndpoints() throws Exception {
		String adminToken = mockUserAndToken("admin@codearena.edu", UserRole.ADMIN, 1L);
		when(adminSqlChallengeService.searchChallenges(any(), any(), any(), any(), any(), eq(0), eq(20)))
				.thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0, false, false));
		when(adminSqlChallengeService.getChallengeDetail(1L))
				.thenReturn(new AdminSqlChallengeDetailResponse(
						1L, 6L, "dbms", "DBMS", null, null, null,
						"select-all", "Select All", Difficulty.EASY, SqlChallengeMode.QUERY,
						"Select rows", "CREATE TABLE t(id INT);", null, null, null,
						false, false, 2000, 500, 15, 0, false, Instant.now(), Instant.now(),
						List.of(new AdminSqlTestCaseResponse(
								5L, 1L, "Hidden 1", "INSERT INTO t VALUES (1);", null,
								"{\"columns\":[\"id\"],\"rows\":[[1]]}", false, 0, Instant.now()
						))
				));

		mockMvc.perform(get("/api/admin/sql/challenges")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/admin/sql/challenges/1")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.schemaSql").value("CREATE TABLE t(id INT);"))
				.andExpect(jsonPath("$.testCases[0].seedSql").value("INSERT INTO t VALUES (1);"));

		when(adminSqlChallengeService.validateChallenge(eq("admin@codearena.edu"), eq(1L), any()))
				.thenReturn(new AdminSqlValidationResponse(true, "ACCEPTED", 1, 1, null, 12L, "Passed all tests."));
		mockMvc.perform(post("/api/admin/sql/challenges/1/validate")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"referenceQuery":"SELECT id FROM t;"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.valid").value(true))
				.andExpect(jsonPath("$.verdict").value("ACCEPTED"));
	}

	private String mockUserAndToken(String email, UserRole role, Long id) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setEmail(email);
		user.setRole(role);
		user.setActive(true);
		when(userRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(user));

		return Jwts.builder()
				.subject(email)
				.claim("uid", id)
				.claim("role", role.name())
				.issuedAt(new Date())
				.expiration(new Date(System.currentTimeMillis() + 600_000L))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();
	}
}
