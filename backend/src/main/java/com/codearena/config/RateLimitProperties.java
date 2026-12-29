package com.codearena.config;

import com.codearena.security.ClientIpResolver;
import jakarta.annotation.PostConstruct;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configurable rate-limiting settings for public authentication endpoints and authenticated
 * code-execution endpoints.
 */
@Component
@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

	private static final Set<String> ALLOWED_FORWARDED_HEADERS = Set.of(
			"x-forwarded-for",
			"x-envoy-external-address",
			"x-real-ip"
	);

	private boolean enabled = true;
	private boolean trustForwardedHeaders = false;
	private String forwardedHeaderName = "X-Forwarded-For";
	private List<String> trustedProxies = new ArrayList<>();
	private int maxTrackedBuckets = 10_000;

	private EndpointLimit login = new EndpointLimit(10, 10, 60);
	private EndpointLimit register = new EndpointLimit(5, 5, 300);
	private EndpointLimit forgotPassword = new EndpointLimit(5, 5, 300);
	private EndpointLimit resetPassword = new EndpointLimit(10, 10, 300);
	private EndpointLimit refresh = new EndpointLimit(60, 60, 60);
	private EndpointLimit logout = new EndpointLimit(30, 30, 60);
	private EndpointLimit checkUsername = new EndpointLimit(60, 60, 60);
	private EndpointLimit registerVerifyOtp = new EndpointLimit(10, 10, 300);
	private EndpointLimit supportContact = new EndpointLimit(5, 5, 300);
	private EndpointLimit run = new EndpointLimit(15, 15, 60);
	private EndpointLimit submit = new EndpointLimit(6, 6, 60);
	private EndpointLimit sqlRun = new EndpointLimit(10, 10, 60);
	private EndpointLimit sqlSubmit = new EndpointLimit(5, 5, 60);
	private EndpointLimit mcqSubmit = new EndpointLimit(30, 30, 60);
	private EndpointLimit mcqAttemptCreate = new EndpointLimit(15, 15, 60);
	private EndpointLimit mcqAttemptSubmit = new EndpointLimit(20, 20, 60);
	private EndpointLimit diagnosticsJava = new EndpointLimit(30, 30, 60);

	@PostConstruct
	public void validate() {
		if (maxTrackedBuckets < 100) {
			throw new IllegalStateException("app.rate-limit.max-tracked-buckets must be at least 100.");
		}
		if (forwardedHeaderName == null
				|| !ALLOWED_FORWARDED_HEADERS.contains(forwardedHeaderName.trim().toLowerCase(Locale.ROOT))) {
			throw new IllegalStateException(
					"app.rate-limit.forwarded-header-name must be one of X-Envoy-External-Address, X-Forwarded-For, or X-Real-IP."
			);
		}
		if (trustedProxies != null) {
			for (String proxy : trustedProxies) {
				if (proxy != null && !proxy.isBlank() && !ClientIpResolver.isValidIpOrCidr(proxy)) {
					throw new IllegalStateException(
							"Invalid IP or CIDR entry in app.rate-limit.trusted-proxies: " + proxy.trim()
					);
				}
			}
		}
		validateEndpoint("login", login);
		validateEndpoint("register", register);
		validateEndpoint("forgot-password", forgotPassword);
		validateEndpoint("reset-password", resetPassword);
		validateEndpoint("refresh", refresh);
		validateEndpoint("logout", logout);
		validateEndpoint("check-username", checkUsername);
		validateEndpoint("register-verify-otp", registerVerifyOtp);
		validateEndpoint("support-contact", supportContact);
		validateEndpoint("run", run);
		validateEndpoint("submit", submit);
		validateEndpoint("sql-run", sqlRun);
		validateEndpoint("sql-submit", sqlSubmit);
		validateEndpoint("mcq-submit", mcqSubmit);
		validateEndpoint("mcq-attempt-create", mcqAttemptCreate);
		validateEndpoint("mcq-attempt-submit", mcqAttemptSubmit);
		validateEndpoint("diagnostics-java", diagnosticsJava);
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

	public String getForwardedHeaderName() {
		return forwardedHeaderName;
	}

	public void setForwardedHeaderName(String forwardedHeaderName) {
		this.forwardedHeaderName = forwardedHeaderName;
	}

	public List<String> getTrustedProxies() {
		return trustedProxies;
	}

	public void setTrustedProxies(List<String> trustedProxies) {
		this.trustedProxies = trustedProxies != null ? new ArrayList<>(trustedProxies) : new ArrayList<>();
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

	public EndpointLimit getForgotPassword() {
		return forgotPassword;
	}

	public void setForgotPassword(EndpointLimit forgotPassword) {
		this.forgotPassword = forgotPassword;
	}

	public EndpointLimit getResetPassword() {
		return resetPassword;
	}

	public void setResetPassword(EndpointLimit resetPassword) {
		this.resetPassword = resetPassword;
	}

	public EndpointLimit getRefresh() {
		return refresh;
	}

	public void setRefresh(EndpointLimit refresh) {
		this.refresh = refresh;
	}

	public EndpointLimit getLogout() {
		return logout;
	}

	public void setLogout(EndpointLimit logout) {
		this.logout = logout;
	}

	public EndpointLimit getCheckUsername() {
		return checkUsername;
	}

	public void setCheckUsername(EndpointLimit checkUsername) {
		this.checkUsername = checkUsername;
	}

	public EndpointLimit getRegisterVerifyOtp() {
		return registerVerifyOtp;
	}

	public void setRegisterVerifyOtp(EndpointLimit registerVerifyOtp) {
		this.registerVerifyOtp = registerVerifyOtp;
	}

	public EndpointLimit getSupportContact() {
		return supportContact;
	}

	public void setSupportContact(EndpointLimit supportContact) {
		this.supportContact = supportContact;
	}

	public EndpointLimit getMcqSubmit() {
		return mcqSubmit;
	}

	public void setMcqSubmit(EndpointLimit mcqSubmit) {
		this.mcqSubmit = mcqSubmit;
	}

	public EndpointLimit getMcqAttemptCreate() {
		return mcqAttemptCreate;
	}

	public void setMcqAttemptCreate(EndpointLimit mcqAttemptCreate) {
		this.mcqAttemptCreate = mcqAttemptCreate;
	}

	public EndpointLimit getMcqAttemptSubmit() {
		return mcqAttemptSubmit;
	}

	public void setMcqAttemptSubmit(EndpointLimit mcqAttemptSubmit) {
		this.mcqAttemptSubmit = mcqAttemptSubmit;
	}

	public EndpointLimit getDiagnosticsJava() {
		return diagnosticsJava;
	}

	public void setDiagnosticsJava(EndpointLimit diagnosticsJava) {
		this.diagnosticsJava = diagnosticsJava;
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

	public EndpointLimit getSqlRun() {
		return sqlRun;
	}

	public void setSqlRun(EndpointLimit sqlRun) {
		this.sqlRun = sqlRun;
	}

	public EndpointLimit getSqlSubmit() {
		return sqlSubmit;
	}

	public void setSqlSubmit(EndpointLimit sqlSubmit) {
		this.sqlSubmit = sqlSubmit;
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
