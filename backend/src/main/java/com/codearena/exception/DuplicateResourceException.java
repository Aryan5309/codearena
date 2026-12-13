package com.codearena.exception;

/**
 * Thrown when attempting to create a resource with an already-taken unique field.
 */
public class DuplicateResourceException extends RuntimeException {

	public DuplicateResourceException(String message) {
		super(message);
	}
}
