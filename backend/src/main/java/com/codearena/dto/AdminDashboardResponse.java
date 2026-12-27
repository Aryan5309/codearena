package com.codearena.dto;

import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import com.codearena.entity.Difficulty;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.UserRole;
import java.time.Instant;
import java.util.List;

/**
 * Aggregated real-time platform metrics and recent activity for the Admin Overview dashboard.
 */
public record AdminDashboardResponse(
		long totalUsers,
		long activeUsers,
		long totalSubjects,
		long publishedProblems,
		long comingSoonSubjects,
		long totalSubmissions,
		long acceptedSubmissions,
		long totalXpAwarded,
		List<RecentRegistrationItem> recentRegistrations,
		List<RecentSubmissionItem> recentSubmissions,
		List<AttemptedProblemItem> mostAttemptedProblems,
		List<PopularSubjectItem> mostPopularSubjects,
		List<RecentAnnouncementItem> recentAnnouncements
) {
	public record RecentRegistrationItem(
			Long id,
			String fullName,
			String username,
			String email,
			UserRole role,
			boolean active,
			Instant createdAt
	) {
	}

	public record RecentSubmissionItem(
			Long id,
			String username,
			String problemTitle,
			String subjectName,
			String language,
			SubmissionVerdict verdict,
			Integer xpAwarded,
			Instant createdAt
	) {
	}

	public record AttemptedProblemItem(
			Long problemId,
			String title,
			String slug,
			String subjectName,
			Difficulty difficulty,
			long attemptCount,
			long acceptedCount
	) {
	}

	public record PopularSubjectItem(
			Long subjectId,
			String name,
			String slug,
			long publishedProblemCount,
			long attemptCount
	) {
	}

	public record RecentAnnouncementItem(
			Long id,
			String title,
			AnnouncementType type,
			AnnouncementStatus status,
			Instant publishedAt,
			Instant createdAt
	) {
	}
}
