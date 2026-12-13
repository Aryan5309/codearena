package com.codearena.config;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configurable rate-limiting settings for public authentication endpoints and authenticated
 * code-execution endpoints.
 */
@Component
@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

	private boolean enabled = true;
	private boolean trustForwardedHeaders = false;
	private int maxTrackedBuckets = 10_000;

	private EndpointLimit login = new EndpointLimit(10, 10, 60);
	private EndpointLimit register = new EndpointLimit(5, 5, 300);
	private EndpointLimit run = new EndpointLimit(15, 15, 60);
	private EndpointLimit submit = new EndpointLimit(6, 6, 60);

	@PostConstruct
	public void validate() {
		if (maxTrackedBuckets < 100) {
			throw new IllegalStateException("app.rate-limit.max-tracked-buckets must be at least 100.");
		}
		validateEndpoint("login", login);
		validateEndpoint("register", register);
		validateEndpoint("run", run);
		validateEndpoint("submit", submit);
	}

	private void validateEndpoint(String name, EndpointLimit limit) {
		if (limit == null) {
			throw new IllegalStateException("app.rate-limit." + name + " configuration must not be null.");
		}
		if (limit.getCapacity() < 1 || limit.getRefillTokens() < 1 || limit.getRefillPeriodSeconds() < 1) {
			throw new IllegalStateException(
					"app.rate-limit." + name + " capacity, refillTokens, and refillPeriodSeconds must be positive."
			);
		}
	}

	public boolean isEnabled() {
		return enabled;
	}

	public void setEnabled(boolean enabled) {
		this.enabled = enabled;
	}

	public boolean isTrustForwardedHeaders() {
		return trustForwardedHeaders;
	}

	public void setTrustForwardedHeaders(boolean trustForwardedHeaders) {
		this.trustForwardedHeaders = trustForwardedHeaders;
	}

	public int getMaxTrackedBuckets() {
		return maxTrackedBuckets;
	}

	public void setMaxTrackedBuckets(int maxTrackedBuckets) {
		this.maxTrackedBuckets = maxTrackedBuckets;
	}

	public EndpointLimit getLogin() {
		return login;
	}

	public void setLogin(EndpointLimit login) {
		this.login = login;
	}

	public EndpointLimit getRegister() {
		return register;
	}

	public void setRegister(EndpointLimit register) {
		this.register = register;
	}

	public EndpointLimit getRun() {
		return run;
	}

	public void setRun(EndpointLimit run) {
		this.run = run;
	}

	public EndpointLimit getSubmit() {
		return submit;
	}

	public void setSubmit(EndpointLimit submit) {
		this.submit = submit;
	}

	public static class EndpointLimit {

		private long capacity;
		private long refillTokens;
		private long refillPeriodSeconds;

		public EndpointLimit() {
		}

		public EndpointLimit(long capacity, long refillTokens, long refillPeriodSeconds) {
			this.capacity = capacity;
			this.refillTokens = refillTokens;
			this.refillPeriodSeconds = refillPeriodSeconds;
		}

		public long getCapacity() {
			return capacity;
		}

		public void setCapacity(long capacity) {
			this.capacity = capacity;
		}

		public long getRefillTokens() {
			return refillTokens;
		}

		public void setRefillTokens(long refillTokens) {
			this.refillTokens = refillTokens;
		}

		public long getRefillPeriodSeconds() {
			return refillPeriodSeconds;
		}

		public void setRefillPeriodSeconds(long refillPeriodSeconds) {
			this.refillPeriodSeconds = refillPeriodSeconds;
		}
	}
}
