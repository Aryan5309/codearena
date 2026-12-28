package com.codearena.exception;

/**
 * Thrown strictly AFTER password verification succeeds for an account marked inactive/deactivated.
 * Never thrown for unknown emails or incorrect passwords.
 */
public class AccountDeactivatedException extends RuntimeException {

	public static final String ERROR_CODE = "ACCOUNT_DEACTIVATED";

	public AccountDeactivatedException(String message) {
		super(message);
	}
}
