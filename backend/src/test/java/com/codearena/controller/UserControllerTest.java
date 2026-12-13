package com.codearena.controller;

import com.codearena.config.RateLimitProperties;
import com.codearena.dto.DifficultyBreakdownResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.SolvedProblemResponse;
import com.codearena.dto.SubjectProgressResponse;
import com.codearena.dto.UserProfileResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import com.codearena.security.RateLimitingService;
import com.codearena.security.RestAccessDeniedHandler;
import com.codearena.security.RestAuthenticationEntryPoint;
import com.codearena.security.SecurityConfig;
import com.codearena.service.AuthService;
import com.codearena.service.ProfileStatsService;
import java.time.Instant;
import java.util.List;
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

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(UserController.class)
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
class UserControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtService jwtService;

	@MockitoBean
	private AuthService authService;

	@MockitoBean
	private ProfileStatsService profileStatsService;

	@MockitoBean
	private UserRepository userRepository;

	@Test
	void getCurrentUserReturns401JsonWhenTokenMissingOrInvalid() throws Exception {
		mockMvc.perform(get("/api/users/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.error").value("Unauthorized"));

		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.error").value("Unauthorized"));
	}

	@Test
	void getCurrentUserReturns200WhenBearerJwtIsValid() throws Exception {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", 1L);
		user.setEmail("rohan@college.edu");
		user.setRole(UserRole.STUDENT);
		user.setActive(true);
		String validToken = jwtService.generateToken(user);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(authService.getProfileByEmail("rohan@college.edu")).thenReturn(
				new UserProfileResponse(1L, "Rohan Sharma", "rohan_cs25", "rohan@college.edu", UserRole.STUDENT, 340, Instant.now())
		);

		mockMvc.perform(get("/api/users/me")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value("rohan@college.edu"))
				.andExpect(jsonPath("$.username").value("rohan_cs25"))
				.andExpect(jsonPath("$.role").value("STUDENT"))
				.andExpect(jsonPath("$.totalXp").value(340));
	}

	@Test
	void statsSubmissionsAndSolvesRequireAuthenticationAndReturnRealData() throws Exception {
		mockMvc.perform(get("/api/users/me/stats"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/users/me/submissions"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/users/me/solves"))
				.andExpect(status().isUnauthorized());

		User user = new User();
		ReflectionTestUtils.setField(user, "id", 1L);
		user.setEmail("rohan@college.edu");
		user.setRole(UserRole.STUDENT);
		user.setActive(true);
		String validToken = jwtService.generateToken(user);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(profileStatsService.getMyStats("rohan@college.edu")).thenReturn(
				new ProfileStatsResponse(
						30, 2, 4, 2, 50.0, 1L,
						new DifficultyBreakdownResponse(1, 1, 0),
						List.of(new SubjectProgressResponse("dsa", "DSA", 2, 5))
				)
		);
		when(profileStatsService.getMySubmissions("rohan@college.edu", 0, 10, null)).thenReturn(
				new PagedResponse<>(
						List.of(new UserSubmissionItemResponse(
								9L, "two-sum", "Two Sum", "dsa", "DSA", "java",
								SubmissionVerdict.ACCEPTED, 14, 1024, 10, Instant.now()
						)),
						0, 10, 1, 1, false, false
				)
		);
		when(profileStatsService.getMySolvedProblems("rohan@college.edu", 0, 10)).thenReturn(
				new PagedResponse<>(
						List.of(new SolvedProblemResponse(
								"two-sum", "Two Sum", "dsa", "DSA", Difficulty.EASY, "java", 10, Instant.now()
						)),
						0, 10, 1, 1, false, false
				)
		);

		mockMvc.perform(get("/api/users/me/stats")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalXp").value(30))
				.andExpect(jsonPath("$.solvedCount").value(2))
				.andExpect(jsonPath("$.accuracyPercent").value(50.0));

		mockMvc.perform(get("/api/users/me/submissions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items[0].problemSlug").value("two-sum"));

		mockMvc.perform(get("/api/users/me/solves")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items[0].problemSlug").value("two-sum"));
	}
}
