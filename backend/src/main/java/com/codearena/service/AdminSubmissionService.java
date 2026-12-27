package com.codearena.service;

import com.codearena.dto.AdminSubmissionDetailResponse;
import com.codearena.dto.AdminSubmissionSummaryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.entity.Problem;
import com.codearena.entity.Submission;
import com.codearena.entity.SubmissionVerdict;
import com.codearena.entity.User;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.SubmissionRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Paginated administrative read access to student submissions (never exposes hidden test cases).
 */
@Service
public class AdminSubmissionService {

	private static final int MAX_PAGE_SIZE = 50;

	private final SubmissionRepository submissionRepository;

	public AdminSubmissionService(SubmissionRepository submissionRepository) {
		this.submissionRepository = submissionRepository;
	}

	@Transactional(readOnly = true)
	public PagedResponse<AdminSubmissionSummaryResponse> searchSubmissions(
			String username,
			Long subjectId,
			Long problemId,
			String language,
			SubmissionVerdict verdict,
			int page,
			int size
	) {
		int safePage = Math.max(0, page);
		int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
		String normalizedUsername = (username != null && !username.isBlank()) ? username.trim() : null;
		String normalizedLanguage = (language != null && !language.isBlank()) ? language.trim() : null;

		Page<AdminSubmissionSummaryResponse> result = submissionRepository.searchAdminSubmissions(
				normalizedUsername,
				subjectId,
				problemId,
				normalizedLanguage,
				verdict,
				PageRequest.of(safePage, safeSize)
		);

		return new PagedResponse<>(
				result.getContent(),
				result.getNumber(),
				result.getSize(),
				result.getTotalElements(),
				result.getTotalPages(),
				result.hasNext(),
				result.hasPrevious()
		);
	}

	@Transactional(readOnly = true)
	public AdminSubmissionDetailResponse getSubmissionDetail(Long id) {
		Submission sub = submissionRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Submission not found."));
		User user = sub.getUser();
		Problem problem = sub.getProblem();
		return new AdminSubmissionDetailResponse(
				sub.getId(),
				user.getId(),
				user.getUsername(),
				user.getFullName(),
				problem.getId(),
				problem.getSlug(),
				problem.getTitle(),
				problem.getSubject() != null ? problem.getSubject().getName() : "",
				sub.getLanguage(),
				sub.getVerdict(),
				sub.getExecutionTimeMs(),
				sub.getMemoryUsedKb(),
				sub.getXpAwarded(),
				sub.getSourceCode(),
				sub.getCreatedAt()
		);
	}
}
