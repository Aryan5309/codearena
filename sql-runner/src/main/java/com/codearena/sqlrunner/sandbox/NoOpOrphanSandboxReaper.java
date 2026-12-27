package com.codearena.sqlrunner.sandbox;

import java.time.Duration;
import org.springframework.stereotype.Component;

/**
 * Safe Stage 19.2B default reaper — creates and drops zero real sandbox resources.
 */
@Component
public class NoOpOrphanSandboxReaper implements OrphanSandboxReaper {

	@Override
	public void register(SandboxHandle handle) {
		// No-op until the real remote MySQL sandbox is introduced in Stage 19.2C/19.2D.
	}

	@Override
	public void unregister(String executionId) {
		// No-op.
	}

	@Override
	public int sweepExpired(Duration maxAge) {
		return 0;
	}
}
