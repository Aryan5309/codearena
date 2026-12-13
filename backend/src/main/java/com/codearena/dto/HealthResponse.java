package com.codearena.dto;

/**
 * Response payload returned by the backend health-check endpoint.
 */
public record HealthResponse(String status, String message) {
}
