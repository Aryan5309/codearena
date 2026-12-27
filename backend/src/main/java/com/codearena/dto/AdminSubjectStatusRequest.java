package com.codearena.dto;

/**
 * Request payload for updating subject active, comingSoon, or published flags.
 */
public record AdminSubjectStatusRequest(
		Boolean active,
		Boolean comingSoon,
		Boolean published
) {
}
