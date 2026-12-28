package com.codearena.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Standard error response payload for REST API client errors.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(int status, String error, String message, String code) {

	public ApiErrorResponse(int status, String error, String message) {
		this(status, error, message, null);
	}
}
