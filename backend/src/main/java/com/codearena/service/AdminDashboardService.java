package com.codearena.service;

import com.codearena.dto.AdminDashboardResponse;
import com.codearena.dto.AdminDashboardResponse.AttemptedProblemItem;
import com.codearena.dto.AdminDashboardResponse.PopularSubjectItem;
import com.codearena.dto.AdminDashboardResponse.RecentAnnouncementItem;
import com.codearena.dto.AdminDashboardResponse.RecentRegistrationItem;
import com.codearena.dto.AdminDashboardResponse.RecentSubmissionItem;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.repository.AnnouncementRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionRepository;
import com.codearena.repository.UserRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Aggregates real-time database metrics and recent activity for the Admin Dashboard overview.
 */
@Service
public class AdminDashboardService {

	private final UserRepository userRepository;
	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;
	private final SubmissionRepository submissionRepository;
	private final AnnouncementRepository announcementRepository;

	public AdminDashboardService(
			UserRepository userRepository,
			SubjectRepository subjectRepository,
			ProblemRepository problemRepository,
			SubmissionRepository submissionRepository,
			AnnouncementRepository announcementRepository
	) {
		this.userRepository = userRepository;
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
		this.submissionRepository = submissionRepository;
		this.announcementRepository = announcementRepository;
	}

	@Transactional(readOnly = true)
	public AdminDashboardResponse getOverview() {
		long totalUsers = userRepository.count();
		long activeUsers = userRepository.countByActiveTrue();
		long totalSubjects = subjectRepository.count();
		long publishedProblems = problemRepository.countByPublishedTrue();
		long comingSoonSubjects = subjectRepository.countByComingSoonTrueAndActiveTrue();
		// Also count active subjects with zero published problems as coming soon if not explicitly flagged
		Map<Long, Long> publishedBySubject = new HashMap<>();
		for (Object[] row : problemRepository.countPublishedBySubject()) {
			if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
				publishedBySubject.put(id.longValue(), cnt.longValue());
			}
		}
		long computedComingSoon = subjectRepository.findAllByOrderByDisplayOrderAscNameAsc()
				.stream()
				.filter(s -> Boolean.TRUE.equals(s.getActive())
						&& (Boolean.TRUE.equals(s.getComingSoon())
						|| publishedBySubject.getOrDefault(s.getId(), 0L) == 0L))
				.count();
		comingSoonSubjects = Math.max(comingSoonSubjects, computedComingSoon);

		long totalSubmissions = submissionRepository.count();
		long acceptedSubmissions = submissionRepository.countByVerdict(SubmissionVerdict.ACCEPTED);
		long totalXpAwarded = userRepository.sumTotalXp();

		List<RecentRegistrationItem> recentRegistrations = userRepository
				.findTop5ByOrderByCreatedAtDescIdDesc()
				.stream()
				.map(u -> new RecentRegistrationItem(
						u.getId(),
						u.getFullName(),
						u.getUsername(),
						u.getEmail(),
						u.getRole(),
						Boolean.TRUE.equals(u.getActive()),
						u.getCreatedAt()
				))
				.toList();

		List<RecentSubmissionItem> recentSubmissions = submissionRepository
				.findRecentWithDetails(PageRequest.of(0, 8))
				.stream()
				.map(s -> new RecentSubmissionItem(
						s.getId(),
						s.getUser().getUsername(),
						s.getProblem().getTitle(),
						s.getProblem().getSubject().getName(),
						s.getLanguage(),
						s.getVerdict(),
						s.getXpAwarded(),
						s.getCreatedAt()
				))
				.toList();

		List<AttemptedProblemItem> mostAttempted = submissionRepository
				.findMostAttemptedProblems(PageRequest.of(0, 5))
				.stream()
				.map(row -> new AttemptedProblemItem(
						((Number) row[0]).longValue(),
						(String) row[1],
						(String) row[2],
						(String) row[3],
						(Difficulty) row[4],
						((Number) row[5]).longValue(),
						row[6] != null ? ((Number) row[6]).longValue() : 0L
				))
				.toList();

		List<PopularSubjectItem> popularSubjects = submissionRepository
				.findMostPopularSubjects(PageRequest.of(0, 5))
				.stream()
				.map(row -> {
					Long subjectId = ((Number) row[0]).longValue();
					return new PopularSubjectItem(
							subjectId,
							(String) row[1],
							(String) row[2],
							publishedBySubject.getOrDefault(subjectId, 0L),
							((Number) row[3]).longValue()
					);
				})
				.toList();

		List<RecentAnnouncementItem> recentAnnouncements = announcementRepository
				.findTop5ByOrderByCreatedAtDescIdDesc()
				.stream()
				.map(a -> new RecentAnnouncementItem(
						a.getId(),
						a.getTitle(),
						a.getType(),
						a.getStatus(),
						a.getPublishedAt(),
						a.getCreatedAt()
				))
				.toList();

		return new AdminDashboardResponse(
				totalUsers,
				activeUsers,
				totalSubjects,
				publishedProblems,
				comingSoonSubjects,
				totalSubmissions,
				acceptedSubmissions,
				totalXpAwarded,
				recentRegistrations,
				recentSubmissions,
				mostAttempted,
				popularSubjects,
				recentAnnouncements
		);
	}
}
