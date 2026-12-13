package com.codearena.dto;

import java.util.List;

/**
 * Generic paginated API response envelope with explicit page metadata.
 */
public record PagedResponse<T>(
		List<T> items,
		int page,
		int size,
		long totalElements,
		int totalPages,
		boolean hasNext,
		boolean hasPrevious
) {
}
