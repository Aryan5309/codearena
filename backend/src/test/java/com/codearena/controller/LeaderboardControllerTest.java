package com.codearena.controller;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.security.JwtService;
import com.codearena.service.LeaderboardService;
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

@WebMvcTest(LeaderboardController.class)
@Import(GlobalExceptionHandler.class)
@AutoConfigureMockMvc(addFilters = false)
class LeaderboardControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private LeaderboardService leaderboardService;

	@MockitoBean
	private JwtService jwtService;

	@Test
	void getLeaderboardReturnsPublicSafeEntriesWithoutSensitiveFields() throws Exception {
		PagedResponse<LeaderboardEntryResponse> response = new PagedResponse<>(
				List.of(new LeaderboardEntryResponse(1, "rohan_cs25", "Rohan Sharma", 120, 6)),
				0, 10, 1, 1, false, false
		);
		when(leaderboardService.getLeaderboard(0, 10)).thenReturn(response);

		mockMvc.perform(get("/api/leaderboard"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items.length()").value(1))
				.andExpect(jsonPath("$.items[0].rank").value(1))
				.andExpect(jsonPath("$.items[0].username").value("rohan_cs25"))
				.andExpect(jsonPath("$.items[0].fullName").value("Rohan Sharma"))
				.andExpect(jsonPath("$.items[0].totalXp").value(120))
				.andExpect(jsonPath("$.items[0].solvedCount").value(6))
				.andExpect(jsonPath("$.items[0].email").doesNotExist())
				.andExpect(jsonPath("$.items[0].passwordHash").doesNotExist());
	}

	@Test
	void getLeaderboardReturns400OnInvalidPagination() throws Exception {
		when(leaderboardService.getLeaderboard(-1, 10))
				.thenThrow(new IllegalArgumentException("Page index must not be negative."));

		mockMvc.perform(get("/api/leaderboard").param("page", "-1"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400));
	}
}
