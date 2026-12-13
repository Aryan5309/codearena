package com.codearena.config;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuration properties for Judge0 CE sandbox execution.
 * Disabled by default; base URL and optional credentials are injected solely via environment variables.
 */
@Component
@ConfigurationProperties(prefix = "judge0")
public class Judge0Properties {

	private boolean enabled = false;
	private String baseUrl = "";
	private String apiKeyHeader = "X-Auth-Token";
	private String apiKey = "";
	private String apiHostHeader = "";
	private String apiHost = "";
	private int connectTimeoutMs = 5000;
	private int readTimeoutMs = 10000;
	private int pollIntervalMs = 500;
	private int maxPollAttempts = 20;
	private long maxExecutionWallMs = 45_000L;
	private int cpuTimeLimitSeconds = 2;
	private int wallTimeLimitSeconds = 5;
	private int memoryLimitKb = 256000;
	private int maxSourceCodeBytes = 65536;
	private int maxFileSizeKb = 1024;
	private int maxOutputChars = 8192;
	private Map<String, Integer> languageIds = new LinkedHashMap<>();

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
		this.baseUrl = baseUrl;
	}

	public String getApiKeyHeader() {
		return apiKeyHeader;
	}

	public void setApiKeyHeader(String apiKeyHeader) {
		this.apiKeyHeader = apiKeyHeader;
	}

	public String getApiKey() {
		return apiKey;
	}

	public void setApiKey(String apiKey) {
		this.apiKey = apiKey;
	}

	public String getApiHostHeader() {
		return apiHostHeader;
	}

	public void setApiHostHeader(String apiHostHeader) {
		this.apiHostHeader = apiHostHeader;
	}

	public String getApiHost() {
		return apiHost;
	}

	public void setApiHost(String apiHost) {
		this.apiHost = apiHost;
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

	public int getPollIntervalMs() {
		return pollIntervalMs;
	}

	public void setPollIntervalMs(int pollIntervalMs) {
		this.pollIntervalMs = pollIntervalMs;
	}

	public int getMaxPollAttempts() {
		return maxPollAttempts;
	}

	public void setMaxPollAttempts(int maxPollAttempts) {
		this.maxPollAttempts = maxPollAttempts;
	}

	public long getMaxExecutionWallMs() {
		return maxExecutionWallMs;
	}

	public void setMaxExecutionWallMs(long maxExecutionWallMs) {
		this.maxExecutionWallMs = maxExecutionWallMs;
	}

	public int getCpuTimeLimitSeconds() {
		return cpuTimeLimitSeconds;
	}

	public void setCpuTimeLimitSeconds(int cpuTimeLimitSeconds) {
		this.cpuTimeLimitSeconds = cpuTimeLimitSeconds;
	}

	public int getWallTimeLimitSeconds() {
		return wallTimeLimitSeconds;
	}

	public void setWallTimeLimitSeconds(int wallTimeLimitSeconds) {
		this.wallTimeLimitSeconds = wallTimeLimitSeconds;
	}

	public int getMemoryLimitKb() {
		return memoryLimitKb;
	}

	public void setMemoryLimitKb(int memoryLimitKb) {
		this.memoryLimitKb = memoryLimitKb;
	}

	public int getMaxSourceCodeBytes() {
		return maxSourceCodeBytes;
	}

	public void setMaxSourceCodeBytes(int maxSourceCodeBytes) {
		this.maxSourceCodeBytes = maxSourceCodeBytes;
	}

	public int getMaxFileSizeKb() {
		return maxFileSizeKb;
	}

	public void setMaxFileSizeKb(int maxFileSizeKb) {
		this.maxFileSizeKb = maxFileSizeKb;
	}

	public int getMaxOutputChars() {
		return maxOutputChars;
	}

	public void setMaxOutputChars(int maxOutputChars) {
		this.maxOutputChars = maxOutputChars;
	}

	public Map<String, Integer> getLanguageIds() {
		return languageIds;
	}

	public void setLanguageIds(Map<String, Integer> languageIds) {
		this.languageIds = languageIds;
	}
}
