package com.codearena.security;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.controller.AdminMcqController;
import com.codearena.controller.AdminTopicController;
import com.codearena.controller.McqController;
import com.codearena.controller.TopicController;
import com.codearena.dto.AdminMcqQuestionResponse;
import com.codearena.dto.AdminTopicResponse;
import com.codearena.dto.McqAnswerResultResponse;
import com.codearena.dto.McqAttemptCreatedResponse;
import com.codearena.dto.McqAttemptDetailResponse;
import com.codearena.dto.McqAttemptSummaryResponse;
import com.codearena.dto.McqQuestionPublicResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.TopicResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.McqOption;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.exception.ResourceNotFoundException;
import java.math.BigDecimal;
import com.codearena.repository.UserRepository;
import com.codearena.service.McqService;
import com.codearena.service.TopicService;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
		TopicController.class,
		AdminTopicController.class,
		McqController.class,
		AdminMcqController.class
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
		"app.jwt.secret=stage18-security-test-secret-key-at-least-32-chars",
		"app.jwt.expiration-ms=900000",
		"app.cors.allowed-origins=http://localhost:5173",
		"app.rate-limit.enabled=false"
})
class Stage18SecurityAuthorizationTest {

	private static final String TEST_SECRET = "stage18-security-test-secret-key-at-least-32-chars";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private TopicService topicService;

	@MockitoBean
	private McqService mcqService;

	@MockitoBean
	private UserRepository userRepository;

	@Test
	void unauthenticatedRequestsToTopicsAndMcqReturn401() throws Exception {
		mockMvc.perform(get("/api/subjects/dsa/topics")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/mcq/questions")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/subjects/1/topics")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/admin/mcq/questions")).andExpect(status().isUnauthorized());
	}

	@Test
	void authenticatedStudentCanFetchPublishedTopicsAndMcqsWithoutAnswerLeakage() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);
		when(topicService.getPublishedTopicsBySubject("dsa"))
				.thenReturn(List.of(new TopicResponse(
						2L, 1L, "dsa", "DSA", "arrays", "Arrays", "Array fundamentals", 1, 3, 5
				)));
		when(mcqService.listPublishedQuestions("student@codearena.edu", "dsa", null, null, 0, 20))
				.thenReturn(new PagedResponse<>(
						List.of(new McqQuestionPublicResponse(
								42L, 1L, "dsa", "DSA", 2L, "arrays", "Arrays",
								Difficulty.EASY, "Time complexity of array access?",
								"O(1)", "O(n)", "O(log n)", "O(n^2)", 5, 1, false
						)),
						0, 20, 1, 1, false, false
				));

		mockMvc.perform(get("/api/subjects/dsa/topics")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].slug").value("arrays"))
				.andExpect(jsonPath("$[0].mcqQuestionCount").value(5));

		mockMvc.perform(get("/api/mcq/questions")
						.param("subjectSlug", "dsa")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items[0].id").value(42))
				.andExpect(jsonPath("$.items[0].correctOption").doesNotExist())
				.andExpect(jsonPath("$.items[0].explanation").doesNotExist());
	}

	@Test
	void expiredStudentJwtReturns401OnTopicsAndMcqEndpoints() throws Exception {
		String expiredToken = Jwts.builder()
				.subject("student@codearena.edu")
				.claim("uid", 10L)
				.claim("role", UserRole.STUDENT.name())
				.issuedAt(new Date(System.currentTimeMillis() - 120_000L))
				.expiration(new Date(System.currentTimeMillis() - 60_000L))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();

		mockMvc.perform(get("/api/subjects/dsa/topics")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(get("/api/mcq/questions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void studentRoleIsBlockedFromAllAdminTopicAndMcqEndpointsWith403() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);

		mockMvc.perform(get("/api/admin/subjects/1/topics")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/admin/subjects/1/topics")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"Arrays","slug":"arrays","displayOrder":1,"published":false}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(put("/api/admin/topics/1")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"Arrays","slug":"arrays","displayOrder":1,"published":false}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/api/admin/topics/1/publish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/api/admin/topics/1/unpublish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(get("/api/admin/mcq/questions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(post("/api/admin/mcq/questions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectId":1,"difficulty":"EASY","questionText":"Q?","optionA":"A","optionB":"B","optionC":"C","optionD":"D","correctOption":"A","explanation":"Exp","xpReward":5}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(put("/api/admin/mcq/questions/1")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectId":1,"difficulty":"EASY","questionText":"Q?","optionA":"A","optionB":"B","optionC":"C","optionD":"D","correctOption":"A","explanation":"Exp","xpReward":5}
								"""))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/api/admin/mcq/questions/1/publish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());

		mockMvc.perform(patch("/api/admin/mcq/questions/1/unpublish")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isForbidden());
	}

	@Test
	void studentGetMcqNeverExposesCorrectOptionOrExplanation() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);
		when(mcqService.getPublishedQuestion("student@codearena.edu", 42L))
				.thenReturn(new McqQuestionPublicResponse(
						42L, 1L, "dsa", "DSA", 2L, "arrays", "Arrays",
						Difficulty.EASY, "Time complexity of array access?",
						"O(1)", "O(n)", "O(log n)", "O(n^2)", 5, 1, false
				));

		mockMvc.perform(get("/api/mcq/questions/42")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(42))
				.andExpect(jsonPath("$.optionA").value("O(1)"))
				.andExpect(jsonPath("$.correctOption").doesNotExist())
				.andExpect(jsonPath("$.explanation").doesNotExist());
	}

	@Test
	void adminRoleCanAccessAdminTopicAndMcqEndpoints() throws Exception {
		String adminToken = mockUserAndToken("admin@codearena.edu", UserRole.ADMIN, 1L);
		when(topicService.getAdminTopicsBySubject(1L))
				.thenReturn(List.of(new AdminTopicResponse(
						5L, 1L, "dsa", "DSA", "arrays", "Arrays", "Basics", 1, true, 2, 3, Instant.now(), Instant.now()
				)));
		when(mcqService.searchAdminQuestions(any(), any(), any(), any(), eq(0), eq(20)))
				.thenReturn(new PagedResponse<>(
						List.of(new AdminMcqQuestionResponse(
								7L, 1L, "dsa", "DSA", 5L, "arrays", "Arrays",
								Difficulty.EASY, "Q?", "A", "B", "C", "D",
								McqOption.B, "Because B", 5, 1, true, Instant.now(), Instant.now()
						)),
						0, 20, 1, 1, false, false
				));

		mockMvc.perform(get("/api/admin/subjects/1/topics")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].slug").value("arrays"));

		mockMvc.perform(get("/api/admin/mcq/questions")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items[0].correctOption").value("B"))
				.andExpect(jsonPath("$.items[0].explanation").value("Because B"));
	}

	@Test
	void mcqApiContractsValidateInputsIgnoreTamperingAndEnforceConfidentiality() throws Exception {
		String studentToken = mockUserAndToken("student@codearena.edu", UserRole.STUDENT, 10L);

		// Invalid selected option -> 400
		when(mcqService.submitSingleAnswer("student@codearena.edu", 42L, "Z"))
				.thenThrow(new IllegalArgumentException("Invalid option 'Z'. Must be A, B, C, or D."));
		mockMvc.perform(post("/api/mcq/questions/42/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"selectedOption":"Z"}
								"""))
				.andExpect(status().isBadRequest());

		// Client-injected userId / xpAwarded ignored; authenticated email always used
		when(mcqService.submitSingleAnswer("student@codearena.edu", 42L, "B"))
				.thenReturn(new McqAnswerResultResponse(
						100L, 42L, McqOption.B, true, McqOption.B, "Because B", 5, true, Instant.now()
				));
		mockMvc.perform(post("/api/mcq/questions/42/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"selectedOption":"B","userId":999,"xpAwarded":99999}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.xpAwarded").value(5))
				.andExpect(jsonPath("$.correct").value(true));

		// Unpublished question submit -> 404
		when(mcqService.submitSingleAnswer("student@codearena.edu", 77L, "A"))
				.thenThrow(new ResourceNotFoundException("MCQ question not found."));
		mockMvc.perform(post("/api/mcq/questions/77/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"selectedOption":"A"}
								"""))
				.andExpect(status().isNotFound());

		// Null element inside questionIds -> 400 Bean Validation error
		mockMvc.perform(post("/api/mcq/attempts")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectSlug":"dsa","questionIds":[1,null,3]}
								"""))
				.andExpect(status().isBadRequest());

		// Valid attempt creation -> 201 Created without answer keys
		when(mcqService.createAttempt(eq("student@codearena.edu"), any()))
				.thenReturn(new McqAttemptCreatedResponse(
						55L, "dsa", "DSA", "arrays", "Arrays", 1, Instant.now(),
						List.of(new McqQuestionPublicResponse(
								42L, 1L, "dsa", "DSA", 2L, "arrays", "Arrays",
								Difficulty.EASY, "Q?", "A", "B", "C", "D", 5, 1, false
						))
				));
		mockMvc.perform(post("/api/mcq/attempts")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"subjectSlug":"dsa","topicSlug":"arrays","questionIds":[42]}
								"""))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.attemptId").value(55))
				.andExpect(jsonPath("$.questions[0].correctOption").doesNotExist())
				.andExpect(jsonPath("$.questions[0].explanation").doesNotExist());

		// Double submit -> 409 Conflict
		when(mcqService.submitAttempt(eq("student@codearena.edu"), eq(55L), any()))
				.thenThrow(new DuplicateResourceException("This MCQ attempt has already been submitted."));
		mockMvc.perform(post("/api/mcq/attempts/55/submit")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"answers":[{"questionId":42,"selectedOption":"B"}]}
								"""))
				.andExpect(status().isConflict());

		// /history routes cleanly without colliding with /{attemptId}
		when(mcqService.getAttemptHistory("student@codearena.edu"))
				.thenReturn(List.of(new McqAttemptSummaryResponse(
						55L, "dsa", "DSA", "arrays", "Arrays",
						1, 1, 0, new BigDecimal("100.00"), 5, Instant.now(), Instant.now(), true
				)));
		mockMvc.perform(get("/api/mcq/attempts/history")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].attemptId").value(55));

		// Unsubmitted attempt detail returns empty results (no answer keys)
		when(mcqService.getOwnedAttempt("student@codearena.edu", 56L))
				.thenReturn(new McqAttemptDetailResponse(
						56L, "dsa", "DSA", null, null, 1, 0, 0, BigDecimal.ZERO, 0,
						Instant.now(), null, false, List.of(), List.of()
				));
		mockMvc.perform(get("/api/mcq/attempts/56")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.submitted").value(false))
				.andExpect(jsonPath("$.results").isEmpty());

		// Cross-user attempt access -> 404
		when(mcqService.getOwnedAttempt("student@codearena.edu", 999L))
				.thenThrow(new ResourceNotFoundException("MCQ attempt not found."));
		mockMvc.perform(get("/api/mcq/attempts/999")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isNotFound());

		// Ambiguous topic slug without subjectSlug -> 409 Conflict
		when(topicService.getPublishedTopicBySlug("intro", null))
				.thenThrow(new DuplicateResourceException("Multiple subjects contain a published topic with slug 'intro'. Please specify subjectSlug."));
		mockMvc.perform(get("/api/topics/intro")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken))
				.andExpect(status().isConflict());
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
