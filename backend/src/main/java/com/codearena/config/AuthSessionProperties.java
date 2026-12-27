package com.codearena.config;

import jakarta.annotation.PostConstruct;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configurable persistent session, refresh-token rotation, cookie, and CSRF settings.
 */
@Component
@ConfigurationProperties(prefix = "app.auth")
public class AuthSessionProperties {

	private static final Set<String> ALLOWED_SAME_SITE = Set.of("Strict", "Lax", "None");

	private long refreshExpirationMs = 604_800_000L; // 7 days
	private long rememberMeExpirationMs = 2_592_000_000L; // 30 days
	private boolean refreshRotationEnabled = true;
	private String refreshCookieName = "codearena_refresh_token";
	private String refreshCookiePath = "/api/auth";
	private boolean cookieSecure = false;
	private String cookieSameSite = "Lax";
	private boolean csrfHeaderRequired = true;

	@PostConstruct
	public void validate() {
		if (refreshExpirationMs <= 0) {
			throw new IllegalStateException("app.auth.refresh-expiration-ms must be greater than zero.");
		}
		if (rememberMeExpirationMs <= 0) {
			throw new IllegalStateException("app.auth.remember-me-expiration-ms must be greater than zero.");
		}
		if (refreshCookieName == null || refreshCookieName.isBlank()) {
			throw new IllegalStateException("app.auth.refresh-cookie-name must not be blank.");
		}
		if (refreshCookiePath == null || !refreshCookiePath.startsWith("/")) {
			throw new IllegalStateException("app.auth.refresh-cookie-path must start with '/'.");
		}
		if (cookieSameSite == null || !ALLOWED_SAME_SITE.contains(cookieSameSite)) {
			throw new IllegalStateException("app.auth.cookie-same-site must be Strict, Lax, or None.");
		}
		if ("None".equals(cookieSameSite) && !cookieSecure) {
			throw new IllegalStateException("app.auth.cookie-secure must be true when cookie-same-site is None.");
		}
	}

	public long getRefreshExpirationMs() {
		return refreshExpirationMs;
	}

	public void setRefreshExpirationMs(long refreshExpirationMs) {
		this.refreshExpirationMs = refreshExpirationMs;
	}

	public long getRememberMeExpirationMs() {
		return rememberMeExpirationMs;
	}

	public void setRememberMeExpirationMs(long rememberMeExpirationMs) {
		this.rememberMeExpirationMs = rememberMeExpirationMs;
	}

	public boolean isRefreshRotationEnabled() {
		return refreshRotationEnabled;
	}

	public void setRefreshRotationEnabled(boolean refreshRotationEnabled) {
		this.refreshRotationEnabled = refreshRotationEnabled;
	}

	public String getRefreshCookieName() {
		return refreshCookieName;
	}

	public void setRefreshCookieName(String refreshCookieName) {
		this.refreshCookieName = refreshCookieName;
	}

	public String getRefreshCookiePath() {
		return refreshCookiePath;
	}

	public void setRefreshCookiePath(String refreshCookiePath) {
		this.refreshCookiePath = refreshCookiePath;
	}

	public boolean isCookieSecure() {
		return cookieSecure;
	}

	public void setCookieSecure(boolean cookieSecure) {
		this.cookieSecure = cookieSecure;
	}

	public String getCookieSameSite() {
		return cookieSameSite;
	}

	public void setCookieSameSite(String cookieSameSite) {
		this.cookieSameSite = cookieSameSite;
	}

	public boolean isCsrfHeaderRequired() {
		return csrfHeaderRequired;
	}

	public void setCsrfHeaderRequired(boolean csrfHeaderRequired) {
		this.csrfHeaderRequired = csrfHeaderRequired;
	}
}
