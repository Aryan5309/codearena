package com.codearena.controller;

import com.codearena.dto.SubjectResponse;
import com.codearena.security.JwtService;
import com.codearena.service.SubjectService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SubjectController.class)
@AutoConfigureMockMvc(addFilters = false)
class SubjectControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private SubjectService subjectService;

	@MockitoBean
	private JwtService jwtService;

	@Test
	void getSubjectsReturnsOrderedActiveSubjectResponses() throws Exception {
		when(subjectService.getActiveSubjects()).thenReturn(List.of(
				new SubjectResponse(1L, "dsa", "Data Structures & Algorithms", "Core CS", "DSA track", 1, 5L),
				new SubjectResponse(2L, "java", "Java", "Programming", "Java track", 2, 5L)
		));

		mockMvc.perform(get("/api/subjects"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].id").value(1))
				.andExpect(jsonPath("$[0].slug").value("dsa"))
				.andExpect(jsonPath("$[0].name").value("Data Structures & Algorithms"))
				.andExpect(jsonPath("$[0].category").value("Core CS"))
				.andExpect(jsonPath("$[0].description").value("DSA track"))
				.andExpect(jsonPath("$[0].displayOrder").value(1))
				.andExpect(jsonPath("$[0].publishedProblemCount").value(5))
				.andExpect(jsonPath("$[0].active").doesNotExist())
				.andExpect(jsonPath("$[0].createdAt").doesNotExist())
				.andExpect(jsonPath("$[1].slug").value("java"))
				.andExpect(jsonPath("$[1].displayOrder").value(2))
				.andExpect(jsonPath("$[1].publishedProblemCount").value(5));
	}
}
