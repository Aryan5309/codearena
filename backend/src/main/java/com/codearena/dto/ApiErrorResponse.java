package com.codearena.dto;

/**
 * Standard error response payload for REST API client errors.
 */
public record ApiErrorResponse(int status, String error, String message) {
}
