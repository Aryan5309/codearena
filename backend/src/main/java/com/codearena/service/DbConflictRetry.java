package com.codearena.service;

import java.sql.SQLException;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Supplier;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.dao.TransientDataAccessResourceException;

/**
 * Bounded jittered retry utility strictly for recognized transient DB lock / TiDB write-conflict
 * failures. Never retries syntax, constraint, or arbitrary SQL exceptions.
 */
public final class DbConflictRetry {

	private static final int DEFAULT_MAX_ATTEMPTS = 3;

	private DbConflictRetry() {
	}

	public static <T> T execute(Supplier<T> action) {
		return execute(action, DEFAULT_MAX_ATTEMPTS);
	}

	public static <T> T execute(Supplier<T> action, int maxAttempts) {
		int attempts = Math.max(1, maxAttempts);
		RuntimeException last = null;
		for (int attempt = 1; attempt <= attempts; attempt++) {
			try {
				return action.get();
			} catch (RuntimeException ex) {
				if (!isTransientLockOrConflict(ex) || attempt == attempts) {
					throw ex;
				}
				last = ex;
				sleepWithJitter(attempt);
			}
		}
		throw last;
	}

	public static boolean isTransientLockOrConflict(Throwable throwable) {
		Throwable current = throwable;
		while (current != null) {
			if (current instanceof PessimisticLockingFailureException
					|| current instanceof CannotAcquireLockException
					|| current instanceof TransientDataAccessResourceException
					|| current instanceof QueryTimeoutException) {
				return true;
			}
			if (current instanceof SQLException sqlEx) {
				String state = sqlEx.getSQLState();
				int code = sqlEx.getErrorCode();
				// 40001 = serialization failure; 1205 = lock wait timeout; 1213 = deadlock; 9007 = TiDB write conflict
				if ("40001".equals(state) || code == 1205 || code == 1213 || code == 9007) {
					return true;
				}
			}
			current = current.getCause();
		}
		return false;
	}

	private static void sleepWithJitter(int attempt) {
		long baseMs = 20L * (1L << Math.min(attempt - 1, 4));
		long jitterMs = ThreadLocalRandom.current().nextLong(5L, baseMs + 10L);
		try {
			Thread.sleep(jitterMs);
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException("Interrupted while retrying transient database conflict.", ex);
		}
	}
}
