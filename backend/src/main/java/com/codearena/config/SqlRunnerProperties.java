package com.codearena.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Environment-backed configuration for the isolated remote SQL runner client.
 * Disabled by default ({@code app.sql-runner.enabled=false}).
 */
@Component
@ConfigurationProperties(prefix = "app.sql-runner")
public class SqlRunnerProperties {

	private boolean enabled = false;
	private String baseUrl = "";
	private String internalToken = "";
	private int connectTimeoutMs = 2_000;
	private int readTimeoutMs = 15_000;
	private int maxOutputBytes = 262_144;

	public boolean isEnabled() {
		return enabled;
	}

	public void setEnabled(boolean enabled) {
		this.enabled = enabled;
	}

	public String getBaseUrl() {
		return baseUrl;
	}

	public void setBaseUrl(String baseUrl) {
		this.baseUrl = baseUrl != null ? baseUrl.trim() : "";
	}

	public String getInternalToken() {
		return internalToken;
	}

	public void setInternalToken(String internalToken) {
		this.internalToken = internalToken != null ? internalToken : "";
	}

	public int getConnectTimeoutMs() {
		return connectTimeoutMs;
	}

	public void setConnectTimeoutMs(int connectTimeoutMs) {
		this.connectTimeoutMs = connectTimeoutMs;
	}

	public int getReadTimeoutMs() {
		return readTimeoutMs;
	}

	public void setReadTimeoutMs(int readTimeoutMs) {
		this.readTimeoutMs = readTimeoutMs;
	}

	public int getMaxOutputBytes() {
		return maxOutputBytes;
	}

	public void setMaxOutputBytes(int maxOutputBytes) {
		this.maxOutputBytes = maxOutputBytes;
	}
}
