package com.codearena.controller;

import com.codearena.dto.ProblemDetailResponse;
import com.codearena.dto.ProblemResponse;
import com.codearena.dto.SampleTestCaseResponse;
import com.codearena.entity.Difficulty;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.security.JwtService;
import com.codearena.service.ProblemService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProblemController.class)
@Import(GlobalExceptionHandler.class)
@AutoConfigureMockMvc(addFilters = false)
class ProblemControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private ProblemService problemService;

	@MockitoBean
	private JwtService jwtService;

	@Test
	void getProblemsBySubjectReturnsListSummaryFieldsOnly() throws Exception {
		when(problemService.getPublishedProblemsBySubject("java", null)).thenReturn(List.of(
				new ProblemResponse(104L, "bank-account-class", "Implement BankAccount Class", Difficulty.EASY, 10, "java", "Java")
		));

		mockMvc.perform(get("/api/subjects/java/problems"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(104))
				.andExpect(jsonPath("$[0].slug").value("bank-account-class"))
				.andExpect(jsonPath("$[0].title").value("Implement BankAccount Class"))
				.andExpect(jsonPath("$[0].difficulty").value("EASY"))
				.andExpect(jsonPath("$[0].xpReward").value(10))
				.andExpect(jsonPath("$[0].subjectSlug").value("java"))
				.andExpect(jsonPath("$[0].subjectName").value("Java"))
				.andExpect(jsonPath("$[0].statement").doesNotExist())
				.andExpect(jsonPath("$[0].constraintsText").doesNotExist())
				.andExpect(jsonPath("$[0].sampleInput").doesNotExist());
	}

	@Test
	void getProblemsBySubjectPassesDifficultyParam() throws Exception {
		when(problemService.getPublishedProblemsBySubject("dsa", "easy")).thenReturn(List.of());

		mockMvc.perform(get("/api/subjects/dsa/problems").param("difficulty", "easy"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void getProblemsBySubjectReturns404ForMissingSubject() throws Exception {
		when(problemService.getPublishedProblemsBySubject("missing", null))
				.thenThrow(new ResourceNotFoundException("Subject not found: missing"));

		mockMvc.perform(get("/api/subjects/missing/problems"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.message").value("Subject not found: missing"));
	}

	@Test
	void getProblemsBySubjectReturns400ForInvalidDifficulty() throws Exception {
		when(problemService.getPublishedProblemsBySubject("java", "EXPERT"))
				.thenThrow(new IllegalArgumentException("Invalid difficulty 'EXPERT'. Allowed values: EASY, MEDIUM, HARD."));

		mockMvc.perform(get("/api/subjects/java/problems").param("difficulty", "EXPERT"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.message").value("Invalid difficulty 'EXPERT'. Allowed values: EASY, MEDIUM, HARD."));
	}

	@Test
	void getProblemBySlugReturnsFullDetailsWithSampleTestCases() throws Exception {
		ProblemDetailResponse detail = new ProblemDetailResponse(
				1L,
				"two-sum",
				"Two Sum",
				Difficulty.EASY,
				10,
				"dsa",
				"Data Structures & Algorithms",
				"Find two indices.",
				"2 <= n <= 10^4",
				"Line 1: n target",
				"i j",
				"4 9\n2 7 11 15",
				"0 1",
				List.of(new SampleTestCaseResponse(11L, "4 9\n2 7 11 15", "0 1", 1))
		);

		when(problemService.getPublishedProblemBySlug("two-sum")).thenReturn(detail);

		mockMvc.perform(get("/api/problems/two-sum"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(1))
				.andExpect(jsonPath("$.slug").value("two-sum"))
				.andExpect(jsonPath("$.title").value("Two Sum"))
				.andExpect(jsonPath("$.difficulty").value("EASY"))
				.andExpect(jsonPath("$.xpReward").value(10))
				.andExpect(jsonPath("$.subjectSlug").value("dsa"))
				.andExpect(jsonPath("$.subjectName").value("Data Structures & Algorithms"))
				.andExpect(jsonPath("$.statement").value("Find two indices."))
				.andExpect(jsonPath("$.constraints").value("2 <= n <= 10^4"))
				.andExpect(jsonPath("$.inputFormat").value("Line 1: n target"))
				.andExpect(jsonPath("$.outputFormat").value("i j"))
				.andExpect(jsonPath("$.sampleInput").value("4 9\n2 7 11 15"))
				.andExpect(jsonPath("$.sampleOutput").value("0 1"))
				.andExpect(jsonPath("$.sampleTestCases.length()").value(1))
				.andExpect(jsonPath("$.sampleTestCases[0].id").value(11))
				.andExpect(jsonPath("$.sampleTestCases[0].orderIndex").value(1));
	}

	@Test
	void getProblemBySlugReturns404WhenNotFoundOrInaccessible() throws Exception {
		when(problemService.getPublishedProblemBySlug("missing-problem"))
				.thenThrow(new ResourceNotFoundException("Problem not found: missing-problem"));

		mockMvc.perform(get("/api/problems/missing-problem"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.message").value("Problem not found: missing-problem"));
	}
}
