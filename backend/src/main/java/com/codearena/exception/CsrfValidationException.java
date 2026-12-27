package com.codearena.exception;

/**
 * Thrown when a cookie-authenticated session request fails origin or CSRF verification.
 */
public class CsrfValidationException extends RuntimeException {

	public CsrfValidationException(String message) {
		super(message);
	}
}
