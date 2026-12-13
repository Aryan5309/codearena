package com.codearena.service;

import com.codearena.dto.PagedResponse;
import com.codearena.dto.ProfileStatsResponse;
import com.codearena.dto.SolvedProblemResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.Subject;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProfileStatsServiceTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private SubjectRepository subjectRepository;

	@Mock
	private ProblemRepository problemRepository;

	@Mock
	private SubmissionRepository submissionRepository;

	@Mock
	private UserProblemSolveRepository userProblemSolveRepository;

	private ProfileStatsService service;

	@BeforeEach
	void setUp() {
		service = new ProfileStatsService(
				userRepository,
				subjectRepository,
				problemRepository,
				submissionRepository,
				userProblemSolveRepository
		);
	}

	@Test
	void getMyStatsHandlesZeroSubmissionsSafelyWithoutDivisionByZero() {
		User user = buildStudent(5L, "fresh@college.edu", 0);
		Subject dsa = buildSubject(1L, "dsa", "Data Structures & Algorithms");

		when(userRepository.findByEmailIgnoreCase("fresh@college.edu")).thenReturn(Optional.of(user));
		when(userProblemSolveRepository.countByUserId(5L)).thenReturn(0L);
		when(submissionRepository.countByUserId(5L)).thenReturn(0L);
		when(submissionRepository.countByUserIdAndVerdict(5L, SubmissionVerdict.ACCEPTED)).thenReturn(0L);
		when(userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, 0)).thenReturn(2L);
		when(userProblemSolveRepository.countSolvedByDifficultyForUser(5L)).thenReturn(List.of());
		when(problemRepository.countPublishedByActiveSubject()).thenReturn(List.<Object[]>of(new Object[] {1L, 5L}));
		when(userProblemSolveRepository.countSolvedBySubjectForUser(5L)).thenReturn(List.of());
		when(subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc()).thenReturn(List.of(dsa));

		ProfileStatsResponse stats = service.getMyStats("fresh@college.edu");

		assertThat(stats.totalXp()).isZero();
		assertThat(stats.solvedCount()).isZero();
		assertThat(stats.totalSubmissions()).isZero();
		assertThat(stats.acceptedSubmissions()).isZero();
		assertThat(stats.accuracyPercent()).isZero();
		assertThat(stats.rank()).isEqualTo(3L);
		assertThat(stats.difficultyBreakdown().easy()).isZero();
		assertThat(stats.subjectProgress()).hasSize(1);
		assertThat(stats.subjectProgress().get(0).totalProblems()).isEqualTo(5L);
	}

	@Test
	void getMyStatsAggregatesDifficultyAndSubjectProgressAccurately() {
		User user = buildStudent(10L, "rohan@college.edu", 50);
		Subject dsa = buildSubject(1L, "dsa", "DSA");
		Subject java = buildSubject(2L, "java", "Java");

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(userProblemSolveRepository.countByUserId(10L)).thenReturn(3L);
		when(submissionRepository.countByUserId(10L)).thenReturn(6L);
		when(submissionRepository.countByUserIdAndVerdict(10L, SubmissionVerdict.ACCEPTED)).thenReturn(4L);
		when(userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, 50)).thenReturn(0L);
		when(userProblemSolveRepository.countSolvedByDifficultyForUser(10L)).thenReturn(List.of(
				new Object[] {Difficulty.EASY, 2L},
				new Object[] {Difficulty.MEDIUM, 1L}
		));
		when(problemRepository.countPublishedByActiveSubject()).thenReturn(List.of(
				new Object[] {1L, 5L},
				new Object[] {2L, 5L}
		));
		when(userProblemSolveRepository.countSolvedBySubjectForUser(10L)).thenReturn(List.of(
				new Object[] {1L, 2L},
				new Object[] {2L, 1L}
		));
		when(subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc()).thenReturn(List.of(dsa, java));

		ProfileStatsResponse stats = service.getMyStats("rohan@college.edu");

		assertThat(stats.totalXp()).isEqualTo(50);
		assertThat(stats.solvedCount()).isEqualTo(3L);
		assertThat(stats.accuracyPercent()).isEqualTo(66.7);
		assertThat(stats.rank()).isEqualTo(1L);
		assertThat(stats.difficultyBreakdown().easy()).isEqualTo(2L);
		assertThat(stats.difficultyBreakdown().medium()).isEqualTo(1L);
		assertThat(stats.difficultyBreakdown().hard()).isZero();
		assertThat(stats.subjectProgress().get(0).solvedCount()).isEqualTo(2L);
		assertThat(stats.subjectProgress().get(1).solvedCount()).isEqualTo(1L);
	}

	@Test
	void getMySubmissionsSupportsPaginationAndVerdictFiltering() {
		User user = buildStudent(10L, "rohan@college.edu", 50);
		UserSubmissionItemResponse item = new UserSubmissionItemResponse(
				77L, "two-sum", "Two Sum", "dsa", "DSA", "java",
				SubmissionVerdict.ACCEPTED, 12, 1024, 10, Instant.now()
		);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(submissionRepository.findSubmissionHistoryByUserIdAndVerdict(
				eq(10L), eq(SubmissionVerdict.ACCEPTED), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(item)));

		PagedResponse<UserSubmissionItemResponse> page = service.getMySubmissions("rohan@college.edu", 0, 10, "accepted");

		assertThat(page.items()).hasSize(1);
		assertThat(page.items().get(0).problemSlug()).isEqualTo("two-sum");
		assertThat(page.totalElements()).isEqualTo(1L);
		verify(submissionRepository).findSubmissionHistoryByUserIdAndVerdict(
				eq(10L), eq(SubmissionVerdict.ACCEPTED), any(Pageable.class));
	}

	@Test
	void getMySubmissionsRejectsInvalidPaginationAndVerdict() {
		User user = buildStudent(10L, "rohan@college.edu", 50);
		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));

		assertThatThrownBy(() -> service.getMySubmissions("rohan@college.edu", -1, 10, null))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> service.getMySubmissions("rohan@college.edu", 0, 100, null))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> service.getMySubmissions("rohan@college.edu", 0, 10, "INVALID"))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void getMySolvedProblemsReturnsPagedSolvedProblemsForAuthenticatedUserOnly() {
		User user = buildStudent(10L, "rohan@college.edu", 50);
		SolvedProblemResponse solved = new SolvedProblemResponse(
				"two-sum", "Two Sum", "dsa", "DSA", Difficulty.EASY, "java", 10, Instant.now()
		);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));
		when(userProblemSolveRepository.findSolvedProblemsByUserId(eq(10L), any(Pageable.class)))
				.thenReturn(new PageImpl<>(List.of(solved)));

		PagedResponse<SolvedProblemResponse> response = service.getMySolvedProblems("rohan@college.edu", 0, 10);

		assertThat(response.items()).hasSize(1);
		assertThat(response.items().get(0).problemSlug()).isEqualTo("two-sum");
		verify(userProblemSolveRepository).findSolvedProblemsByUserId(eq(10L), any(Pageable.class));
	}

	private User buildStudent(Long id, String email, int totalXp) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setEmail(email);
		user.setUsername("student_" + id);
		user.setFullName("Student " + id);
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(totalXp);
		user.setActive(true);
		return user;
	}

	private Subject buildSubject(Long id, String slug, String name) {
		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", id);
		subject.setSlug(slug);
		subject.setName(name);
		subject.setActive(true);
		return subject;
	}
}
