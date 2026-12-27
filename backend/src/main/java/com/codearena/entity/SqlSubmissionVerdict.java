package com.codearena.entity;

/**
 * Supported verdicts for evaluated SQL challenge submissions.
 */
public enum SqlSubmissionVerdict {
	ACCEPTED,
	WRONG_ANSWER,
	SQL_ERROR,
	TIME_LIMIT_EXCEEDED,
	OUTPUT_LIMIT_EXCEEDED,
	INTERNAL_ERROR
}
