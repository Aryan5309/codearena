package com.codearena.entity;

/**
 * Supported evaluation modes for DBMS SQL challenges.
 */
public enum SqlChallengeMode {
	/** Read-only SELECT queries evaluated directly by comparing returned result sets. */
	QUERY,
	/** Data manipulation (INSERT/UPDATE/DELETE) evaluated via an admin verification query. */
	DML
}
