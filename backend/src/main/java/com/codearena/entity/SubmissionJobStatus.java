package com.codearena.entity;

/**
 * Lifecycle states for durable asynchronous submission jobs in {@code submission_jobs}.
 */
public enum SubmissionJobStatus {
	QUEUED,
	RUNNING,
	COMPLETED,
	EXECUTION_UNAVAILABLE
}
