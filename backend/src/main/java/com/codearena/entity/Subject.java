package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Represents a technical subject track in CodeArena (e.g., DSA, Java, DBMS).
 */
@Entity
@Table(name = "subjects")
public class Subject {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "slug", nullable = false, unique = true, length = 50)
	private String slug;

	@Column(name = "name", nullable = false, length = 100)
	private String name;

	@Column(name = "category", nullable = false, length = 40)
	private String category;

	@Column(name = "description", columnDefinition = "TEXT")
	private String description;

	@Column(name = "display_order", nullable = false)
	private Integer displayOrder = 0;

	@Column(name = "is_active", nullable = false)
	private Boolean active = true;

	@Column(name = "is_coming_soon", nullable = false)
	private Boolean comingSoon = false;

	@Column(name = "is_published", nullable = false)
	private Boolean published = true;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at")
	private Instant updatedAt;

	public Subject() {
	}

	public Long getId() {
		return id;
	}

	public String getSlug() {
		return slug;
	}

	public void setSlug(String slug) {
		this.slug = slug;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getCategory() {
		return category;
	}

	public void setCategory(String category) {
		this.category = category;
	}

	public String getDescription() {
		return description;
	}

	public void setDescription(String description) {
		this.description = description;
	}

	public Integer getDisplayOrder() {
		return displayOrder;
	}

	public void setDisplayOrder(Integer displayOrder) {
		this.displayOrder = displayOrder;
	}

	public Boolean getActive() {
		return active;
	}

	public void setActive(Boolean active) {
		this.active = active;
	}

	public Boolean getComingSoon() {
		return comingSoon;
	}

	public void setComingSoon(Boolean comingSoon) {
		this.comingSoon = comingSoon;
	}

	public Boolean getPublished() {
		return published;
	}

	public void setPublished(Boolean published) {
		this.published = published;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public void setUpdatedAt(Instant updatedAt) {
		this.updatedAt = updatedAt;
	}

	public boolean isAvailableToStudents() {
		return Boolean.TRUE.equals(active)
				&& Boolean.TRUE.equals(published)
				&& !Boolean.TRUE.equals(comingSoon);
	}
}
