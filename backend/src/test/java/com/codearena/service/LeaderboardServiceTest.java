package com.codearena.service;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.LeaderboardUserProjection;
import com.codearena.repository.SubmissionRepository;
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
import org.springframework.test.util.ReflectionTestUtils;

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

	@Mock
	private SubmissionRepository submissionRepository;

	private LeaderboardService leaderboardService;

	@BeforeEach
	void setUp() {
		leaderboardService = new LeaderboardService(
				userRepository,
				userProblemSolveRepository,
				submissionRepository,
				false
		);
	}

	@Test
	void getLeaderboardRanksActiveStudentsAndAggregatesSolvedAndAcceptanceStats() {
		LeaderboardUserProjection first = new LeaderboardUserProjection(11L, "top_coder", "Top Coder", 120);
		LeaderboardUserProjection second = new LeaderboardUserProjection(12L, "second_dev", "Second Dev", 60);

		when(userRepository.findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(first, second), PageRequest.of(1, 2), 4));
		when(userProblemSolveRepository.countSolvedByUserIds(List.of(11L, 12L))).thenReturn(List.of(
				new Object[] {11L, 7L},
				new Object[] {12L, 4L}
		));
		when(submissionRepository.countSubmissionStatsByUserIds(List.of(11L, 12L))).thenReturn(List.of(
				new Object[] {11L, 10L, 8L},
				new Object[] {12L, 6L, 3L}
		));

		PagedResponse<LeaderboardEntryResponse> response = leaderboardService.getLeaderboard(1, 2);

		assertThat(response.items()).hasSize(2);
		assertThat(response.items().get(0).rank()).isEqualTo(3);
		assertThat(response.items().get(0).username()).isEqualTo("top_coder");
		assertThat(response.items().get(0).solvedCount()).isEqualTo(7L);
		assertThat(response.items().get(0).submissionCount()).isEqualTo(10L);
		assertThat(response.items().get(0).acceptanceRate()).isEqualTo(80.0);
		assertThat(response.items().get(0).demo()).isFalse();
		assertThat(response.items().get(1).rank()).isEqualTo(4);
		assertThat(response.items().get(1).solvedCount()).isEqualTo(4L);
		assertThat(response.items().get(1).acceptanceRate()).isEqualTo(50.0);
		verify(userRepository).findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), eq(PageRequest.of(1, 2)));
	}

	@Test
	void getLeaderboardHandlesEmptyStudentListWithoutExtraQueriesAndWithoutDemoLeakInProduction() {
		when(userRepository.findActiveStudentsForLeaderboard(eq(UserRole.STUDENT), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

		PagedResponse<LeaderboardEntryResponse> response = leaderboardService.getLeaderboard(0, 10);

		assertThat(response.items()).isEmpty();
		assertThat(response.totalElements()).isZero();
		verifyNoInteractions(userProblemSolveRepository);
		verifyNoInteractions(submissionRepository);
	}

	@Test
	void getLeaderboardInDevModeIncludesFiveDemoStudentsSortedByXpWithoutOverwritingRealUsers() {
		LeaderboardService devLeaderboardService = new LeaderboardService(
				userRepository,
				userProblemSolveRepository,
				submissionRepository,
				true
		);

		User realTop = new User();
		ReflectionTestUtils.setField(realTop, "id", 77L);
		realTop.setUsername("rohan_cs25");
		realTop.setFullName("Rohan Sharma");
		realTop.setTotalXp(500);

		User collidingReal = new User();
		ReflectionTestUtils.setField(collidingReal, "id", 88L);
		collidingReal.setUsername("aarav_codes");
		collidingReal.setFullName("Real Aarav");
		collidingReal.setTotalXp(100);

		when(userRepository.findByRoleAndActiveTrue(UserRole.STUDENT)).thenReturn(List.of(realTop, collidingReal));
		when(userProblemSolveRepository.countSolvedByUserIds(List.of(77L, 88L))).thenReturn(List.of(
				new Object[] {77L, 25L},
				new Object[] {88L, 5L}
		));
		when(submissionRepository.countSubmissionStatsByUserIds(List.of(77L, 88L))).thenReturn(List.of(
				new Object[] {77L, 30L, 25L},
				new Object[] {88L, 10L, 5L}
		));

		PagedResponse<LeaderboardEntryResponse> response = devLeaderboardService.getLeaderboard(0, 10);

		// 2 real users + 4 non-colliding demo users = 6 total (real aarav_codes is preserved, never overwritten)
		assertThat(response.totalElements()).isEqualTo(6L);
		assertThat(response.items().get(0).username()).isEqualTo("rohan_cs25");
		assertThat(response.items().get(0).rank()).isEqualTo(1);
		assertThat(response.items().get(0).demo()).isFalse();

		assertThat(response.items().get(1).username()).isEqualTo("priya_dev");
		assertThat(response.items().get(1).rank()).isEqualTo(2);
		assertThat(response.items().get(1).demo()).isTrue();
		assertThat(response.items().get(1).avatarUrl()).isEqualTo("/avatars/priya-verma.png");

		assertThat(response.items().get(5).username()).isEqualTo("aarav_codes");
		assertThat(response.items().get(5).fullName()).isEqualTo("Real Aarav");
		assertThat(response.items().get(5).demo()).isFalse();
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
