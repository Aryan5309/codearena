package com.codearena.dto;

import com.codearena.entity.Difficulty;
import com.codearena.entity.McqOption;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.UserRole;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Strictly read-only DTOs for the Admin Panel's Complete Student Profile & Activity Analytics views.
 * Never includes password hashes, JWT tokens, refresh token hashes, OTPs, or active quiz answer keys.
 */
public final class AdminStudentProfileDtos {

	private AdminStudentProfileDtos() {
	}

	public record AdminStudentProfileOverviewResponse(
			Long id,
			String fullName,
			String username,
			String email,
			UserRole role,
			boolean active,
			String accountStatusLabel,
			Instant createdAt,
			boolean lastLoginExactTracked,
			Instant lastSessionAt,
			Instant lastActivityAt,
			int totalXp,
			Long leaderboardRank,
			long totalSolvedCodingProblems,
			long totalCodingSubmissions,
			long acceptedCodingSubmissions,
			long failedCodingSubmissions,
			double codingAccuracyPercent,
			long totalMcqPracticeAttempts,
			long totalMcqQuizAttempts,
			long completedMcqQuizzes,
			long mcqSolvedQuestions,
			long mcqAttemptedAnswers,
			double averageMcqQuizScorePercent,
			double mcqAccuracyPercent,
			long completedMockTests,
			boolean mockTestFeatureAvailable,
			int codingXp,
			int mcqXp,
			int sqlXp,
			int liveLedgerXp,
			int verifiedHistoricalXp,
			int accountedTotalXp,
			int unattributedXpDelta,
			long sqlSolvedCount,
			long sqlSubmissionCount,
			double sqlAccuracyPercent,
			int subjectsPracticedCount,
			long totalRecordedActivityCount,
			DifficultyBreakdownResponse difficultyBreakdown,
			List<SubjectProgressResponse> subjectProgress,
			List<UserSubmissionItemResponse> heatmapSubmissions
	) {}

	public record XpTransactionItemResponse(
			String entryKey,
			Long ledgerId,
			String activityType,
			String sourceType,
			Long sourceRefId,
			String relatedEntityType,
			Long relatedEntityId,
			String relatedCode,
			String relatedTitle,
			String subjectSlug,
			String subjectName,
			int xpAmount,
			String reason,
			String origin,
			Instant createdAt,
			Integer originalXp,
			Integer hintsUsed,
			BigDecimal xpMultiplier,
			String rewardPolicyVersion
	) {
		public XpTransactionItemResponse(
				String entryKey,
				Long ledgerId,
				String activityType,
				String sourceType,
				Long sourceRefId,
				String relatedEntityType,
				Long relatedEntityId,
				String relatedCode,
				String relatedTitle,
				String subjectSlug,
				String subjectName,
				int xpAmount,
				String reason,
				String origin,
				Instant createdAt
		) {
			this(
					entryKey, ledgerId, activityType, sourceType, sourceRefId,
					relatedEntityType, relatedEntityId, relatedCode, relatedTitle,
					subjectSlug, subjectName, xpAmount, reason, origin, createdAt,
					null, null, null, null
			);
		}
	}

	public record AdminXpHistoryResponse(
			int userBalanceXp,
			int liveLedgerXp,
			int verifiedHistoricalXp,
			int accountedTotalXp,
			int unattributedXpDelta,
			Map<String, Integer> xpByActivityType,
			Map<String, Integer> xpBySubject,
			boolean hasDeductionsOrReversals,
			List<XpTransactionItemResponse> items,
			int page,
			int size,
			long totalElements,
			int totalPages,
			boolean hasNext,
			boolean hasPrevious
	) {}

	public record AdminCodingActivityItemResponse(
			Long id,
			Long problemId,
			String problemSlug,
			String problemTitle,
			String subjectSlug,
			String subjectName,
			Difficulty difficulty,
			String language,
			SubmissionVerdict verdict,
			Integer executionTimeMs,
			Integer memoryUsedKb,
			Integer passedTestCases,
			Integer totalTestCases,
			boolean testCaseCountsRecorded,
			int xpAwarded,
			boolean firstAcceptedSolve,
			Instant createdAt
	) {}

	public record AdminMcqAttemptItemResponse(
			Long attemptId,
			String mode,
			String title,
			String subjectSlug,
			String subjectName,
			String topicSlug,
			String topicName,
			int totalQuestions,
			int correctCount,
			int answeredIncorrectCount,
			int unansweredCount,
			int marksObtained,
			int maxMarks,
			BigDecimal scorePercent,
			int xpAwarded,
			String status,
			Long durationSeconds,
			Instant startedAt,
			Instant submittedAt
	) {}

	public record AdminMcqAttemptQuestionResponse(
			Long questionId,
			String questionText,
			String optionA,
			String optionB,
			String optionC,
			String optionD,
			McqOption selectedOption,
			Boolean correct,
			McqOption correctOption,
			String explanation
	) {}

	public record AdminMcqAttemptDetailResponse(
			Long attemptId,
			String mode,
			String title,
			String subjectSlug,
			String subjectName,
			String topicSlug,
			String topicName,
			int totalQuestions,
			int correctCount,
			int answeredIncorrectCount,
			int unansweredCount,
			int marksObtained,
			int maxMarks,
			BigDecimal scorePercent,
			int xpAwarded,
			String status,
			boolean answerKeysRedacted,
			Long durationSeconds,
			Instant startedAt,
			Instant submittedAt,
			List<AdminMcqAttemptQuestionResponse> questions
	) {}

	public record AdminMockTestsResponse(
			boolean available,
			String message,
			List<Object> items,
			int page,
			int size,
			long totalElements,
			int totalPages,
			boolean hasNext,
			boolean hasPrevious
	) {}

	public record AdminSubjectProgressItemResponse(
			String subjectSlug,
			String subjectName,
			long totalProblemsAvailable,
			long uniqueProblemsSolved,
			long totalSubmissions,
			long acceptedSubmissions,
			long mcqAttemptedAnswers,
			long mcqSolvedQuestions,
			long mcqCompletedQuizzes,
			long sqlSolvedCount,
			long sqlSubmissions,
			int codingXp,
			int mcqXp,
			int sqlXp,
			int totalXpFromSubject,
			Integer codingProgressPercent,
			Instant lastActivityAt
	) {}

	public record AdminActivityEventResponse(
			String eventId,
			String category,
			String eventType,
			String description,
			String subjectSlug,
			String subjectName,
			String relatedCode,
			String relatedTitle,
			Integer xpDelta,
			String status,
			Instant occurredAt
	) {}

	public record AdminActivityTimelineResponse(
			List<AdminActivityEventResponse> items,
			int page,
			int size,
			long totalElements,
			int totalPages,
			boolean hasNext,
			boolean hasPrevious,
			int windowCap,
			boolean windowTruncated
	) {}
}
