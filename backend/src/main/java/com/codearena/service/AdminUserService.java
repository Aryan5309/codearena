package com.codearena.service;

import com.codearena.dto.AdminUserDetailResponse;
import com.codearena.dto.AdminUserSummaryResponse;
import com.codearena.dto.DifficultyBreakdownResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.dto.UserSubmissionItemResponse;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserProblemSolveRepository;
import com.codearena.repository.UserRepository;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative user management service. Never exposes password hashes or JWT secrets,
 * and enforces owner-admin safety checks on account deactivation.
 */
@Service
public class AdminUserService {

	private static final int MAX_PAGE_SIZE = 50;

	private final UserRepository userRepository;
	private final SubmissionRepository submissionRepository;
	private final UserProblemSolveRepository solveRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final AdminAuditService adminAuditService;

	public AdminUserService(
			UserRepository userRepository,
			SubmissionRepository submissionRepository,
			UserProblemSolveRepository solveRepository,
			RefreshTokenRepository refreshTokenRepository,
			AdminAuditService adminAuditService
	) {
		this.userRepository = userRepository;
		this.submissionRepository = submissionRepository;
		this.solveRepository = solveRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.adminAuditService = adminAuditService;
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminUserSummaryResponse> searchUsers(
			String search,
			Boolean active,
			UserRole role,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		String normalizedSearch = (search != null && !search.isBlank()) ? search.trim() : null;

		Page<User> usersPage = userRepository.searchAdminUsers(
				normalizedSearch,
				active,
				role,
				PageRequest.of(safePage, safeSize)
		);

		List<Long> userIds = usersPage.getContent().stream().map(User::getId).toList();
		Map<Long, Long> submissionCounts = new HashMap<>();
		Map<Long, Long> solvedCounts = new HashMap<>();

		if (!userIds.isEmpty()) {
			for (Object[] row : submissionRepository.countByUserIds(userIds)) {
				if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
					submissionCounts.put(id.longValue(), cnt.longValue());
				}
			}
			for (Object[] row : solveRepository.countSolvedByUserIds(userIds)) {
				if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
					solvedCounts.put(id.longValue(), cnt.longValue());
				}
			}
		}

		List<AdminUserSummaryResponse> items = usersPage.getContent()
				.stream()
				.map(u -> {
					int xp = u.getTotalXp() != null ? u.getTotalXp() : 0;
					Integer rank = (u.getRole() == UserRole.STUDENT && Boolean.TRUE.equals(u.getActive()))
							? (int) userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, xp) + 1
							: null;
					return new AdminUserSummaryResponse(
							u.getId(),
							u.getFullName(),
							u.getUsername(),
							u.getEmail(),
							u.getRole(),
							Boolean.TRUE.equals(u.getActive()),
							xp,
							submissionCounts.getOrDefault(u.getId(), 0L),
							solvedCounts.getOrDefault(u.getId(), 0L),
							rank,
							u.getCreatedAt()
					);
				})
				.toList();

		return new PagedResponse<>(
				items,
				usersPage.getNumber(),
				usersPage.getSize(),
				usersPage.getTotalElements(),
				usersPage.getTotalPages(),
				usersPage.hasNext(),
				usersPage.hasPrevious()
		);
	}

	@Transactional(readOnly = true)
	public AdminUserDetailResponse getUserDetail(Long id) {
		User user = userRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("User not found."));

		int xp = user.getTotalXp() != null ? user.getTotalXp() : 0;
		long totalSubmissions = submissionRepository.countByUserId(user.getId());
		long acceptedSubmissions = submissionRepository.countByUserIdAndVerdict(
				user.getId(), SubmissionVerdict.ACCEPTED);
		long solvedCount = solveRepository.countByUserId(user.getId());
		Integer rank = (user.getRole() == UserRole.STUDENT && Boolean.TRUE.equals(user.getActive()))
				? (int) userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, xp) + 1
				: null;

		long easy = 0L;
		long medium = 0L;
		long hard = 0L;
		for (Object[] row : solveRepository.countSolvedByDifficultyForUser(user.getId())) {
			if (row != null && row.length >= 2 && row[0] instanceof Difficulty diff && row[1] instanceof Number cnt) {
				switch (diff) {
					case EASY -> easy = cnt.longValue();
					case MEDIUM -> medium = cnt.longValue();
					case HARD -> hard = cnt.longValue();
				}
			}
		}

		List<UserSubmissionItemResponse> recentSubmissions = submissionRepository
				.findSubmissionHistoryByUserId(
						user.getId(),
						PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt"))
				)
				.getContent();

		return new AdminUserDetailResponse(
				user.getId(),
				user.getFullName(),
				user.getUsername(),
				user.getEmail(),
				user.getRole(),
				Boolean.TRUE.equals(user.getActive()),
				xp,
				totalSubmissions,
				acceptedSubmissions,
				solvedCount,
				rank,
				new DifficultyBreakdownResponse(easy, medium, hard),
				recentSubmissions,
				user.getCreatedAt()
		);
	}

	@Transactional
	public AdminUserSummaryResponse updateUserStatus(String adminEmail, Long id, boolean active) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		User target = userRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("User not found."));

		if (!active && target.getId().equals(admin.getId())) {
			throw new IllegalArgumentException("You cannot deactivate your own active administrator account.");
		}
		if (!active && target.getRole() == UserRole.ADMIN
				&& userRepository.findActiveByRoleForUpdate(UserRole.ADMIN).size() <= 1) {
			throw new IllegalArgumentException("Cannot deactivate the only active administrator account.");
		}

		target.setActive(active);
		User saved = userRepository.save(target);
		if (!active) {
			refreshTokenRepository.revokeAllActiveByUserId(saved.getId(), Instant.now());
		}

		adminAuditService.recordAction(
				admin,
				active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
				"USER",
				saved.getId(),
				"username=" + saved.getUsername() + ",role=" + saved.getRole()
		);

		return buildSummaryResponse(saved);
	}

	@Transactional
	public AdminUserSummaryResponse updateUserRole(String adminEmail, Long id, UserRole nextRole) {
		User admin = adminAuditService.requireActiveAdmin(adminEmail);
		if (nextRole != UserRole.ADMIN && nextRole != UserRole.STUDENT) {
			throw new IllegalArgumentException("Role must be ADMIN or STUDENT.");
		}

		User target = userRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("User not found."));

		UserRole previousRole = target.getRole();
		if (previousRole == nextRole) {
			return buildSummaryResponse(target);
		}

		if (nextRole == UserRole.STUDENT) {
			if (target.getId().equals(admin.getId())) {
				throw new IllegalArgumentException("You cannot demote your own administrator account.");
			}
			if (previousRole == UserRole.ADMIN
					&& Boolean.TRUE.equals(target.getActive())
					&& userRepository.findActiveByRoleForUpdate(UserRole.ADMIN).size() <= 1) {
				throw new IllegalArgumentException("Cannot demote the only active administrator account.");
			}
		}

		if (nextRole == UserRole.ADMIN && !Boolean.TRUE.equals(target.getActive())) {
			throw new IllegalArgumentException("Cannot promote a deactivated account to administrator.");
		}

		target.setRole(nextRole);
		User saved = userRepository.save(target);

		adminAuditService.recordAction(
				admin,
				nextRole == UserRole.ADMIN ? "USER_PROMOTED_TO_ADMIN" : "USER_DEMOTED_TO_STUDENT",
				"USER",
				saved.getId(),
				"username=" + saved.getUsername() + ",fromRole=" + previousRole + ",toRole=" + nextRole
		);

		return buildSummaryResponse(saved);
	}

	private AdminUserSummaryResponse buildSummaryResponse(User saved) {
		int xp = saved.getTotalXp() != null ? saved.getTotalXp() : 0;
		long totalSubmissions = submissionRepository.countByUserId(saved.getId());
		long solvedCount = solveRepository.countByUserId(saved.getId());
		Integer rank = (saved.getRole() == UserRole.STUDENT && Boolean.TRUE.equals(saved.getActive()))
				? (int) userRepository.countByRoleAndActiveTrueAndTotalXpGreaterThan(UserRole.STUDENT, xp) + 1
				: null;

		return new AdminUserSummaryResponse(
				saved.getId(),
				saved.getFullName(),
				saved.getUsername(),
				saved.getEmail(),
				saved.getRole(),
				Boolean.TRUE.equals(saved.getActive()),
				xp,
				totalSubmissions,
				solvedCount,
				rank,
				saved.getCreatedAt()
		);
	}
}
