package com.codearena.service;

import com.codearena.dto.SubjectResponse;
import com.codearena.entity.Subject;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.SubjectRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SubjectServiceTest {

	@Mock
	private SubjectRepository subjectRepository;

	@Mock
	private ProblemRepository problemRepository;

	@InjectMocks
	private SubjectService subjectService;

	@Test
	void getActiveSubjectsMapsEntitiesPreservesOrderAndIncludesPublishedCounts() {
		Subject dsa = buildSubject(1L, "dsa", "Data Structures & Algorithms", "Core CS", "DSA track", 1);
		Subject java = buildSubject(2L, "java", "Java", "Programming", "Java track", 2);
		Subject html = buildSubject(3L, "html", "HTML", "Web", "HTML track", 3);

		when(subjectRepository.findByActiveTrueOrderByDisplayOrderAscNameAsc())
				.thenReturn(List.of(dsa, java, html));
		when(problemRepository.countPublishedByActiveSubject()).thenReturn(List.of(
				new Object[] {1L, 5L},
				new Object[] {2L, 5L}
		));

		List<SubjectResponse> result = subjectService.getActiveSubjects();

		verify(subjectRepository).findByActiveTrueOrderByDisplayOrderAscNameAsc();
		verify(problemRepository).countPublishedByActiveSubject();
		assertThat(result).hasSize(3);
		assertThat(result.get(0)).isEqualTo(
				new SubjectResponse(1L, "dsa", "Data Structures & Algorithms", "Core CS", "DSA track", 1, 5L)
		);
		assertThat(result.get(1)).isEqualTo(
				new SubjectResponse(2L, "java", "Java", "Programming", "Java track", 2, 5L)
		);
		assertThat(result.get(2)).isEqualTo(
				new SubjectResponse(3L, "html", "HTML", "Web", "HTML track", 3, 0L)
		);
	}

	private Subject buildSubject(
			Long id,
			String slug,
			String name,
			String category,
			String description,
			Integer displayOrder
	) {
		Subject subject = new Subject();
		ReflectionTestUtils.setField(subject, "id", id);
		subject.setSlug(slug);
		subject.setName(name);
		subject.setCategory(category);
		subject.setDescription(description);
		subject.setDisplayOrder(displayOrder);
		subject.setActive(true);
		return subject;
	}
}
