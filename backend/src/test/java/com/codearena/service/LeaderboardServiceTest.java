package com.codearena.service;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.UserRole;
import com.codearena.repository.LeaderboardUserProjection;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LeaderboardServiceTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private UserProblemSolveRepository userProblemSolveRepository;

	private LeaderboardService leaderboardService;

	@BeforeEach
	void setUp() {
		leaderboardService = new LeaderboardService(userRepository, userProblemSolveRepository);
	}

	@Test
	void getLeaderboardRanksActiveStudentsAndAggregatesSolvedCounts() {
		LeaderboardUserProjection first = new LeaderboardUserProjection(11L, "top_coder", "Top Coder", 120);
		LeaderboardUserProjection second = new LeaderboardUserProjection(12L, "second_dev", "Second Dev", 60);

		when(userRepository.findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(first, second), PageRequest.of(1, 2), 4));
		when(userProblemSolveRepository.countSolvedByUserIds(List.of(11L, 12L))).thenReturn(List.of(
				new Object[] {11L, 7L},
				new Object[] {12L, 4L}
		));

		PagedResponse<LeaderboardEntryResponse> response = leaderboardService.getLeaderboard(1, 2);

		assertThat(response.items()).hasSize(2);
		assertThat(response.items().get(0).rank()).isEqualTo(3);
		assertThat(response.items().get(0).username()).isEqualTo("top_coder");
		assertThat(response.items().get(0).solvedCount()).isEqualTo(7L);
		assertThat(response.items().get(1).rank()).isEqualTo(4);
		assertThat(response.items().get(1).solvedCount()).isEqualTo(4L);
		verify(userRepository).findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), eq(PageRequest.of(1, 2)));
	}

	@Test
	void getLeaderboardHandlesEmptyStudentListWithoutExtraQueries() {
		when(userRepository.findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

		PagedResponse<LeaderboardEntryResponse> response = leaderboardService.getLeaderboard(0, 10);

		assertThat(response.items()).isEmpty();
		assertThat(response.totalElements()).isZero();
		verifyNoInteractions(userProblemSolveRepository);
	}

	@Test
	void getLeaderboardRejectsInvalidPagination() {
		assertThatThrownBy(() -> leaderboardService.getLeaderboard(-1, 10))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> leaderboardService.getLeaderboard(0, 0))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> leaderboardService.getLeaderboard(0, 51))
				.isInstanceOf(IllegalArgumentException.class);
	}
}
