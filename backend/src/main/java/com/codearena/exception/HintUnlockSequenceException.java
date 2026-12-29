package com.codearena.exception;

/**
 * Thrown when a student attempts to unlock a progressive hint out of sequence
 * (e.g., requesting Hint 2 before Hint 1, or Hint 3 before Hint 2).
 * Mapped to HTTP 409 Conflict.
 */
public class HintUnlockSequenceException extends RuntimeException {
	public HintUnlockSequenceException(String message) {
		super(message);
	}
}
