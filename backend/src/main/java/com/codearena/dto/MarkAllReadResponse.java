package com.codearena.dto;

/**
 * Response returned when marking all unread notifications as read.
 */
public record MarkAllReadResponse(int updatedCount) {
}
