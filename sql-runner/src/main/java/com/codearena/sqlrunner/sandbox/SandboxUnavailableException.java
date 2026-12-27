package com.codearena.sqlrunner.sandbox;

/**
 * Thrown whenever no real isolated MySQL sandbox is available. Always causes fail-closed behavior.
 */
public class SandboxUnavailableException extends RuntimeException {
	public SandboxUnavailableException(String message) {
		super(message);
	}
}
