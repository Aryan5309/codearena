package com.codearena.repository;

import com.codearena.entity.Announcement;
import com.codearena.entity.AnnouncementStatus;
import com.codearena.entity.AnnouncementType;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for administrative {@link Announcement} records.
 */
public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

	Page<Announcement> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

	Page<Announcement> findByStatusOrderByCreatedAtDescIdDesc(
			AnnouncementStatus status,
			Pageable pageable
	);

	Page<Announcement> findByTypeOrderByCreatedAtDescIdDesc(
			AnnouncementType type,
			Pageable pageable
	);

	Page<Announcement> findByStatusAndTypeOrderByCreatedAtDescIdDesc(
			AnnouncementStatus status,
			AnnouncementType type,
			Pageable pageable
	);

	Page<Announcement> findByStatusOrderByPublishedAtDescIdDesc(
			AnnouncementStatus status,
			Pageable pageable
	);

	Page<Announcement> findByStatusAndTypeOrderByPublishedAtDescIdDesc(
			AnnouncementStatus status,
			AnnouncementType type,
			Pageable pageable
	);

	List<Announcement> findTop5ByOrderByCreatedAtDescIdDesc();
}
