package com.codearena.config;

import jakarta.annotation.PostConstruct;
import java.util.Locale;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configurable transactional email settings supporting free HTTPS email APIs
 * (Brevo or Resend) without requiring outbound SMTP ports.
 */
@Component
@ConfigurationProperties(prefix = "app.email")
public class EmailProperties {

	private static final Set<String> ALLOWED_PROVIDERS = Set.of("disabled", "brevo", "resend");

	private boolean enabled = false;
	private String provider = "disabled";
	private String fromName = "CodeArena";
	private String fromAddress = "";
	private String supportAddress = "codearenasupport53@gmail.com";
	private String brevoApiKey = "";
	private String resendApiKey = "";
	private int connectTimeoutMs = 5000;
	private int readTimeoutMs = 10000;

	@PostConstruct
	public void validate() {
		String normalized = provider == null ? "disabled" : provider.trim().toLowerCase(Locale.ROOT);
		if (!ALLOWED_PROVIDERS.contains(normalized)) {
			throw new IllegalStateException("app.email.provider must be one of: disabled, brevo, resend.");
		}
		this.provider = normalized;

		if (connectTimeoutMs < 1000 || readTimeoutMs < 1000) {
			throw new IllegalStateException("app.email timeouts must be at least 1000 ms.");
		}
		if (enabled && !"disabled".equals(normalized)) {
			if (fromAddress == null || fromAddress.isBlank()) {
				throw new IllegalStateException("app.email.from-address must be set when email is enabled.");
			}
			if ("brevo".equals(normalized) && (brevoApiKey == null || brevoApiKey.isBlank())) {
				throw new IllegalStateException("BREVO_API_KEY must be set when EMAIL_PROVIDER=brevo.");
			}
			if ("resend".equals(normalized) && (resendApiKey == null || resendApiKey.isBlank())) {
				throw new IllegalStateException("RESEND_API_KEY must be set when EMAIL_PROVIDER=resend.");
			}
		}
	}

	public boolean isConfiguredAndEnabled() {
		if (!enabled || "disabled".equals(provider) || fromAddress == null || fromAddress.isBlank()) {
			return false;
		}
		if ("brevo".equals(provider)) {
			return brevoApiKey != null && !brevoApiKey.isBlank();
		}
		if ("resend".equals(provider)) {
			return resendApiKey != null && !resendApiKey.isBlank();
		}
		return false;
	}

	public boolean isEnabled() {
		return enabled;
	}

	public void setEnabled(boolean enabled) {
		this.enabled = enabled;
	}

	public String getProvider() {
		return provider;
	}

	public void setProvider(String provider) {
		this.provider = provider;
	}

	public String getFromName() {
		return fromName;
	}

	public void setFromName(String fromName) {
		this.fromName = fromName;
	}

	public String getFromAddress() {
		return fromAddress;
	}

	public void setFromAddress(String fromAddress) {
		this.fromAddress = fromAddress;
	}

	public String getSupportAddress() {
		return (supportAddress == null || supportAddress.isBlank())
				? "codearenasupport53@gmail.com"
				: supportAddress.trim();
	}

	public void setSupportAddress(String supportAddress) {
		this.supportAddress = supportAddress;
	}

	public String getBrevoApiKey() {
		return brevoApiKey;
	}

	public void setBrevoApiKey(String brevoApiKey) {
		this.brevoApiKey = brevoApiKey;
	}

	public String getResendApiKey() {
		return resendApiKey;
	}

	public void setResendApiKey(String resendApiKey) {
		this.resendApiKey = resendApiKey;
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
}
