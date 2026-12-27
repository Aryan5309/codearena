package com.codearena.sqlrunner.service;

public class RunnerCapacityExhaustedException extends RuntimeException {
	public RunnerCapacityExhaustedException(String message) {
		super(message);
	}
}
