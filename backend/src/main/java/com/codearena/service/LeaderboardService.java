package com.codearena.service;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.UserRole;
import com.codearena.repository.LeaderboardUserProjection;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Provides real active-student leaderboard standings ordered by total XP descending.
 */
@Service
public class LeaderboardService {

	private static final int MAX_PAGE_SIZE = 50;

	private final UserRepository userRepository;
	private final UserProblemSolveRepository userProblemSolveRepository;

	public LeaderboardService(
			UserRepository userRepository,
			UserProblemSolveRepository userProblemSolveRepository
	) {
		this.userRepository = userRepository;
		this.userProblemSolveRepository = userProblemSolveRepository;
	}

	@Transactional(readOnly = true)
	public PagedResponse<LeaderboardEntryResponse> getLeaderboard(int page, int size) {
		if (page < 0) {
			throw new IllegalArgumentException("Page index must not be negative.");
		}
		if (size < 1 || size > MAX_PAGE_SIZE) {
			throw new IllegalArgumentException("Page size must be between 1 and " + MAX_PAGE_SIZE + ".");
		}

		Page<LeaderboardUserProjection> studentsPage = userRepository.findActiveStudentsForLeaderboard(
				UserRole.STUDENT,
				PageRequest.of(page, size)
		);

		List<LeaderboardUserProjection> content = studentsPage.getContent();
		Map<Long, Long> solvedCountsByUserId = new HashMap<>();
		if (!content.isEmpty()) {
			List<Long> userIds = content.stream().map(LeaderboardUserProjection::id).toList();
			for (Object[] row : userProblemSolveRepository.countSolvedByUserIds(userIds)) {
				if (row != null && row.length >= 2 && row[0] instanceof Number userId && row[1] instanceof Number count) {
					solvedCountsByUserId.put(userId.longValue(), count.longValue());
				}
			}
		}

		int startRank = page * size + 1;
		List<LeaderboardEntryResponse> entries = new java.util.ArrayList<>(content.size());
		for (int i = 0; i < content.size(); i++) {
			LeaderboardUserProjection student = content.get(i);
			int xp = student.totalXp() != null ? student.totalXp() : 0;
			long solvedCount = solvedCountsByUserId.getOrDefault(student.id(), 0L);
			entries.add(new LeaderboardEntryResponse(
					startRank + i,
					student.username(),
					student.fullName(),
					xp,
					solvedCount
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
}
