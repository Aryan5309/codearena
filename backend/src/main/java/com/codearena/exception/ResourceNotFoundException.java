package com.codearena.exception;

/**
 * Thrown when a requested domain resource does not exist or is inactive.
 */
public class ResourceNotFoundException extends RuntimeException {

	public ResourceNotFoundException(String message) {
		super(message);
	}
}
