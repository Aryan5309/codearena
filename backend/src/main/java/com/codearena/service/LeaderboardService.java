package com.codearena.service;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.repository.LeaderboardUserProjection;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Provides real active-student leaderboard standings ordered by total XP descending.
 * Optionally appends in-memory demo profiles ONLY when {@code app.leaderboard.demo-enabled=true}
 * (development mode). Production keeps demoEnabled=false so only real registered students appear.
 */
@Service
public class LeaderboardService {

	private static final int MAX_PAGE_SIZE = 50;

	private final UserRepository userRepository;
	private final UserProblemSolveRepository userProblemSolveRepository;
	private final SubmissionRepository submissionRepository;
	private final boolean demoEnabled;

	public LeaderboardService(
			UserRepository userRepository,
			UserProblemSolveRepository userProblemSolveRepository
	) {
		this(userRepository, userProblemSolveRepository, null, false);
	}

	@Autowired
	public LeaderboardService(
			UserRepository userRepository,
			UserProblemSolveRepository userProblemSolveRepository,
			SubmissionRepository submissionRepository,
			@Value("${app.leaderboard.demo-enabled:false}") boolean demoEnabled
	) {
		this.userRepository = userRepository;
		this.userProblemSolveRepository = userProblemSolveRepository;
		this.submissionRepository = submissionRepository;
		this.demoEnabled = demoEnabled;
	}

	@Transactional(readOnly = true)
	public PagedResponse<LeaderboardEntryResponse> getLeaderboard(int page, int size) {
		if (page < 0) {
			throw new IllegalArgumentException("Page index must not be negative.");
		}
		if (size < 1 || size > MAX_PAGE_SIZE) {
			throw new IllegalArgumentException("Page size must be between 1 and " + MAX_PAGE_SIZE + ".");
		}

		if (demoEnabled) {
			return getDemoMergedLeaderboard(page, size);
		}

		Page<LeaderboardUserProjection> studentsPage = userRepository.findActiveStudentsForLeaderboard(
				UserRole.STUDENT,
				PageRequest.of(page, size)
		);

		List<LeaderboardUserProjection> content = studentsPage.getContent();
		Map<Long, Long> solvedCountsByUserId = loadSolvedCounts(
				content.stream().map(LeaderboardUserProjection::id).toList()
		);
		Map<Long, SubmissionStats> submissionStatsByUserId = loadSubmissionStats(
				content.stream().map(LeaderboardUserProjection::id).toList()
		);

		int startRank = page * size + 1;
		List<LeaderboardEntryResponse> entries = new ArrayList<>(content.size());
		for (int i = 0; i < content.size(); i++) {
			LeaderboardUserProjection student = content.get(i);
			int xp = student.totalXp() != null ? student.totalXp() : 0;
			long solvedCount = solvedCountsByUserId.getOrDefault(student.id(), 0L);
			SubmissionStats stats = submissionStatsByUserId.getOrDefault(student.id(), SubmissionStats.EMPTY);
			entries.add(new LeaderboardEntryResponse(
					startRank + i,
					student.username(),
					student.fullName(),
					xp,
					solvedCount,
					stats.totalSubmissions(),
					stats.acceptanceRate(),
					null,
					null,
					false
			));
		}

		return new PagedResponse<>(
				entries,
				studentsPage.getNumber(),
				studentsPage.getSize(),
				studentsPage.getTotalElements(),
				studentsPage.getTotalPages(),
				studentsPage.hasNext(),
				studentsPage.hasPrevious()
		);
	}

	private PagedResponse<LeaderboardEntryResponse> getDemoMergedLeaderboard(int page, int size) {
		List<User> activeStudents = userRepository.findByRoleAndActiveTrue(UserRole.STUDENT);
		List<Long> realIds = activeStudents.stream().map(User::getId).toList();
		Map<Long, Long> solvedCounts = loadSolvedCounts(realIds);
		Map<Long, SubmissionStats> submissionStats = loadSubmissionStats(realIds);

		List<UnrankedCandidate> candidates = new ArrayList<>(
				activeStudents.size() + DemoLeaderboardCatalog.getProfiles().size()
		);
		Set<String> seenUsernames = new HashSet<>();

		for (User student : activeStudents) {
			String username = student.getUsername();
			seenUsernames.add(username.toLowerCase(Locale.ROOT));
			int xp = student.getTotalXp() != null ? student.getTotalXp() : 0;
			long solved = solvedCounts.getOrDefault(student.getId(), 0L);
			SubmissionStats stats = submissionStats.getOrDefault(student.getId(), SubmissionStats.EMPTY);
			candidates.add(new UnrankedCandidate(
					username,
					student.getFullName(),
					xp,
					solved,
					stats.totalSubmissions(),
					stats.acceptanceRate(),
					null,
					null,
					false,
					student.getId() != null ? student.getId() : Long.MAX_VALUE
			));
		}

		long demoTieOrder = Long.MAX_VALUE - 100;
		for (DemoLeaderboardCatalog.DemoStudentProfile demo : DemoLeaderboardCatalog.getProfiles()) {
			String normalized = demo.username().toLowerCase(Locale.ROOT);
			if (!seenUsernames.add(normalized)) {
				continue;
			}
			candidates.add(new UnrankedCandidate(
					demo.username(),
					demo.fullName(),
					demo.totalXp(),
					demo.solvedCount(),
					demo.submissionCount(),
					demo.acceptanceRate(),
					demo.avatarUrl(),
					demo.specialization(),
					true,
					demoTieOrder++
			));
		}

		candidates.sort(
				Comparator.comparingInt(UnrankedCandidate::totalXp).reversed()
						.thenComparing(Comparator.comparingLong(UnrankedCandidate::solvedCount).reversed())
						.thenComparingLong(UnrankedCandidate::tieBreaker)
		);

		int totalElements = candidates.size();
		int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / size);
		int fromIndex = Math.min(page * size, totalElements);
		int toIndex = Math.min(fromIndex + size, totalElements);

		List<LeaderboardEntryResponse> pageItems = new ArrayList<>(Math.max(0, toIndex - fromIndex));
		for (int i = fromIndex; i < toIndex; i++) {
			UnrankedCandidate c = candidates.get(i);
			pageItems.add(new LeaderboardEntryResponse(
					i + 1,
					c.username(),
					c.fullName(),
					c.totalXp(),
					c.solvedCount(),
					c.submissionCount(),
					c.acceptanceRate(),
					c.avatarUrl(),
					c.specialization(),
					c.demo()
			));
		}

		boolean hasPrevious = page > 0 && totalPages > 0;
		boolean hasNext = page + 1 < totalPages;
		return new PagedResponse<>(
				pageItems,
				page,
				size,
				totalElements,
				totalPages,
				hasNext,
				hasPrevious
		);
	}

	private Map<Long, Long> loadSolvedCounts(List<Long> userIds) {
		Map<Long, Long> solvedCountsByUserId = new HashMap<>();
		if (userIds.isEmpty()) {
			return solvedCountsByUserId;
		}
		for (Object[] row : userProblemSolveRepository.countSolvedByUserIds(userIds)) {
			if (row != null && row.length >= 2 && row[0] instanceof Number userId && row[1] instanceof Number count) {
				solvedCountsByUserId.put(userId.longValue(), count.longValue());
			}
		}
		return solvedCountsByUserId;
	}

	private Map<Long, SubmissionStats> loadSubmissionStats(List<Long> userIds) {
		Map<Long, SubmissionStats> statsByUserId = new HashMap<>();
		if (submissionRepository == null || userIds.isEmpty()) {
			return statsByUserId;
		}
		for (Object[] row : submissionRepository.countSubmissionStatsByUserIds(userIds)) {
			if (row != null && row.length >= 3 && row[0] instanceof Number userId && row[1] instanceof Number total) {
				long totalCount = total.longValue();
				long acceptedCount = row[2] instanceof Number accepted ? accepted.longValue() : 0L;
				double rate = totalCount > 0 ? Math.round((acceptedCount * 1000.0) / totalCount) / 10.0 : 0.0;
				statsByUserId.put(userId.longValue(), new SubmissionStats(totalCount, rate));
			}
		}
		return statsByUserId;
	}

	private record SubmissionStats(long totalSubmissions, double acceptanceRate) {
		private static final SubmissionStats EMPTY = new SubmissionStats(0L, 0.0);
	}

	private record UnrankedCandidate(
			String username,
			String fullName,
			int totalXp,
			long solvedCount,
			long submissionCount,
			double acceptanceRate,
			String avatarUrl,
			String specialization,
			boolean demo,
			long tieBreaker
	) {
	}
}
