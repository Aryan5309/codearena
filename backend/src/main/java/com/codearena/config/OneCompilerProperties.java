package com.codearena.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuration properties for the OneCompiler Code Execution API ({@code https://api.onecompiler.com/v1/run}).
 * Activated only when {@code judge0.enabled=true} and {@code app.execution.provider=onecompiler}.
 * Credentials are injected solely via environment variables and must never be logged.
 */
@Component
@ConfigurationProperties(prefix = "onecompiler")
public class OneCompilerProperties {

	private String baseUrl = "https://api.onecompiler.com/v1/run";
	private String apiKey = "";
	private int connectTimeoutMs = 5000;
	private int readTimeoutMs = 15000;
	private long maxExecutionWallMs = 45_000L;
	private int maxOutputChars = 8192;

	public String getBaseUrl() {
		return baseUrl;
	}

	public void setBaseUrl(String baseUrl) {
		this.baseUrl = baseUrl;
	}

	public String getApiKey() {
		return apiKey;
	}

	public void setApiKey(String apiKey) {
		this.apiKey = apiKey;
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

	public long getMaxExecutionWallMs() {
		return maxExecutionWallMs;
	}

	public void setMaxExecutionWallMs(long maxExecutionWallMs) {
		this.maxExecutionWallMs = maxExecutionWallMs;
	}

	public int getMaxOutputChars() {
		return maxOutputChars;
	}

	public void setMaxOutputChars(int maxOutputChars) {
		this.maxOutputChars = maxOutputChars;
	}
}
