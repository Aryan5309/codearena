package com.codearena.service;

import com.codearena.dto.SubjectResponse;
import com.codearena.entity.Subject;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service layer for read-only subject operations.
 */
@Service
public class SubjectService {

	private final SubjectRepository subjectRepository;
	private final ProblemRepository problemRepository;

	public SubjectService(SubjectRepository subjectRepository, ProblemRepository problemRepository) {
		this.subjectRepository = subjectRepository;
		this.problemRepository = problemRepository;
	}

	@Transactional(readOnly = true)
	public List<SubjectResponse> getActiveSubjects() {
		Map<Long, Long> publishedCountsBySubjectId = toSubjectCountMap(
				problemRepository.countPublishedByActiveSubject()
		);

		return subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc()
				.stream()
				.filter(subject -> !Boolean.FALSE.equals(subject.getPublished()))
				.map(subject -> toResponse(subject, publishedCountsBySubjectId.getOrDefault(subject.getId(), 0L)))
				.toList();
	}

	private SubjectResponse toResponse(Subject subject, long publishedProblemCount) {
		return new SubjectResponse(
				subject.getId(),
				subject.getSlug(),
				subject.getName(),
				subject.getCategory(),
				subject.getDescription(),
				subject.getDisplayOrder(),
				publishedProblemCount,
				Boolean.TRUE.equals(subject.getComingSoon())
		);
	}

	private Map<Long, Long> toSubjectCountMap(List<Object[]> rows) {
		Map<Long, Long> map = new HashMap<>();
		if (rows == null) {
			return map;
		}
		for (Object[] row : rows) {
			if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number count) {
				map.put(id.longValue(), count.longValue());
			}
		}
		return map;
	}
}
