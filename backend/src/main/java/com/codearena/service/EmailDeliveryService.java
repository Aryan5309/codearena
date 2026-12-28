package com.codearena.service;

import com.codearena.config.EmailProperties;
import com.codearena.exception.ExecutionUnavailableException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Sends transactional password-reset OTP emails via HTTPS API (Brevo or Resend).
 * Never logs OTP values, API keys, or provider secret headers.
 */
@Service
public class EmailDeliveryService {

	private static final Logger log = LoggerFactory.getLogger(EmailDeliveryService.class);
	private static final URI BREVO_SEND_URI = URI.create("https://api.brevo.com/v3/smtp/email");
	private static final URI RESEND_SEND_URI = URI.create("https://api.resend.com/emails");

	private final EmailProperties properties;
	private final ObjectMapper objectMapper;
	private final HttpClient httpClient;

	public EmailDeliveryService(EmailProperties properties, ObjectMapper objectMapper) {
		this.properties = properties;
		this.objectMapper = objectMapper;
		this.httpClient = HttpClient.newBuilder()
				.connectTimeout(Duration.ofMillis(properties.getConnectTimeoutMs()))
				.build();
	}

	public boolean isEnabled() {
		return properties.isConfiguredAndEnabled();
	}

	public void sendPasswordResetOtpEmail(String recipientEmail, String recipientName, String otp, int expiresMinutes) {
		if (!isEnabled()) {
			throw new ExecutionUnavailableException(
					"Password reset email service is not configured on this server yet. Please contact support."
			);
		}

		String safeName = (recipientName == null || recipientName.isBlank())
				? "Student"
				: recipientName.trim();
		String subject = "Your CodeArena Password Reset Code";
		String textBody = """
				Hello %s,

				We received a request to reset your CodeArena password.

				Your 6-digit verification code is: %s

				This code expires in %d minutes and can only be used once.
				If you did not request a password reset, you can safely ignore this email.

				— CodeArena
				""".formatted(safeName, otp, expiresMinutes);

		String htmlBody = """
				<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; background: #FAF7F2; border: 1px solid #E6E0D6; border-radius: 12px; color: #18181B;">
				  <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 16px;">CodeArena</div>
				  <p style="font-size: 14px; line-height: 1.6; margin: 0 0 12px;">Hello %s,</p>
				  <p style="font-size: 14px; line-height: 1.6; margin: 0 0 20px;">We received a request to reset your CodeArena password. Enter the verification code below:</p>
				  <div style="background: #FFFFFF; border: 1px solid #E6E0D6; border-radius: 10px; padding: 18px; text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.25em; color: #D95D24; margin-bottom: 20px;">%s</div>
				  <p style="font-size: 12px; line-height: 1.6; color: #57534E; margin: 0;">This code expires in <strong>%d minutes</strong> and can only be used once. If you did not request this, you can safely ignore this email.</p>
				</div>
				""".formatted(escapeHtml(safeName), escapeHtml(otp), expiresMinutes);

		sendEmail(recipientEmail, safeName, subject, htmlBody, textBody, null,
				"Unable to send verification email right now. Please try again in a few minutes.");
	}

	public void sendRegistrationOtpEmail(String recipientEmail, String recipientName, String otp, int expiresMinutes) {
		if (!isEnabled()) {
			throw new ExecutionUnavailableException(
					"Registration verification email service is not configured on this server yet. Please contact support."
			);
		}

		String safeName = sanitizeHeaderText(
				(recipientName == null || recipientName.isBlank()) ? "Student" : recipientName,
				100
		);
		String subject = "Verify Your CodeArena Email";
		String textBody = """
				Hello %s,

				Welcome to CodeArena! Enter the 6-digit verification code below to finish creating your account:

				%s

				This code expires in %d minutes and can only be used once.
				If you did not try to create a CodeArena account, you can safely ignore this email.

				— CodeArena
				""".formatted(safeName, otp, expiresMinutes);

		String htmlBody = """
				<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; background: #FAF7F2; border: 1px solid #E6E0D6; border-radius: 12px; color: #18181B;">
				  <div style="font-size: 20px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 16px;">CodeArena</div>
				  <p style="font-size: 14px; line-height: 1.6; margin: 0 0 12px;">Hello %s,</p>
				  <p style="font-size: 14px; line-height: 1.6; margin: 0 0 20px;">We've sent a verification code to complete your CodeArena registration:</p>
				  <div style="background: #FFFFFF; border: 1px solid #E6E0D6; border-radius: 10px; padding: 18px; text-align: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.25em; color: #D95D24; margin-bottom: 20px;">%s</div>
				  <p style="font-size: 12px; line-height: 1.6; color: #57534E; margin: 0;">This code expires in <strong>%d minutes</strong> and can only be used once. If you did not request this, you can safely ignore this email.</p>
				</div>
				""".formatted(escapeHtml(safeName), escapeHtml(otp), expiresMinutes);

		sendEmail(recipientEmail, safeName, subject, htmlBody, textBody, null,
				"Unable to send verification email right now. Please try again in a few minutes.");
	}

	public void sendSupportEmail(
			String rawName,
			String rawSubject,
			String rawMessage,
			String verifiedReplyToEmail,
			Instant receivedAt
	) {
		if (!isEnabled()) {
			throw new ExecutionUnavailableException(
					"Unable to send your message right now. Please try again later."
			);
		}

		String safeName = sanitizeHeaderText(rawName, 100);
		String safeUserSubject = sanitizeHeaderText(rawSubject, 150);
		String safeMessage = sanitizeBodyText(rawMessage, 4000);
		String timestamp = (receivedAt != null ? receivedAt : Instant.now()).toString();
		String emailSubject = "[CodeArena Support] - " + safeUserSubject;

		String textBody = """
				Name: %s
				Subject: %s
				Message:
				%s

				Received At: %s
				""".formatted(safeName, safeUserSubject, safeMessage, timestamp);

		String htmlBody = """
				<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #FAF7F2; border: 1px solid #E6E0D6; border-radius: 12px; color: #18181B;">
				  <div style="font-size: 18px; font-weight: 800; margin-bottom: 16px;">CodeArena Support Request</div>
				  <p style="font-size: 14px; margin: 0 0 6px;"><strong>Name:</strong> %s</p>
				  <p style="font-size: 14px; margin: 0 0 12px;"><strong>Subject:</strong> %s</p>
				  <div style="background: #FFFFFF; border: 1px solid #E6E0D6; border-radius: 8px; padding: 14px; font-size: 14px; line-height: 1.6; white-space: pre-wrap; margin-bottom: 16px;">%s</div>
				  <p style="font-size: 12px; color: #57534E; margin: 0;">Received At: %s</p>
				</div>
				""".formatted(
				escapeHtml(safeName),
				escapeHtml(safeUserSubject),
				escapeHtml(safeMessage),
				escapeHtml(timestamp)
		);

		String replyTo = (verifiedReplyToEmail != null && !verifiedReplyToEmail.isBlank())
				? sanitizeHeaderText(verifiedReplyToEmail, 150)
				: null;

		sendEmail(
				properties.getSupportAddress(),
				"CodeArena Support",
				emailSubject,
				htmlBody,
				textBody,
				replyTo,
				"Unable to send your message right now. Please try again later."
		);
	}

	private void sendEmail(
			String recipientEmail,
			String recipientName,
			String subject,
			String htmlBody,
			String textBody,
			String replyToEmail,
			String failureMessage
	) {
		String provider = properties.getProvider();
		try {
			HttpRequest request = switch (provider) {
				case "brevo" -> buildBrevoRequest(recipientEmail, recipientName, subject, htmlBody, textBody, replyToEmail);
				case "resend" -> buildResendRequest(recipientEmail, subject, htmlBody, textBody, replyToEmail);
				default -> throw new ExecutionUnavailableException(failureMessage);
			};

			HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
			if (response.statusCode() < 200 || response.statusCode() >= 300) {
				log.error("Email delivery provider '{}' returned HTTP status {}", provider, response.statusCode());
				throw new ExecutionUnavailableException(failureMessage);
			}
		} catch (ExecutionUnavailableException ex) {
			throw ex;
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			log.error("Email delivery interrupted for provider '{}'", provider);
			throw new ExecutionUnavailableException(failureMessage);
		} catch (IOException ex) {
			log.error("Email delivery I/O failure for provider '{}': {}", provider, ex.getClass().getSimpleName());
			throw new ExecutionUnavailableException(failureMessage);
		}
	}

	private HttpRequest buildBrevoRequest(
			String recipientEmail,
			String recipientName,
			String subject,
			String htmlBody,
			String textBody,
			String replyToEmail
	) throws IOException {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("sender", Map.of("name", properties.getFromName(), "email", properties.getFromAddress()));
		payload.put("to", List.of(Map.of("email", recipientEmail, "name", recipientName)));
		payload.put("subject", subject);
		payload.put("htmlContent", htmlBody);
		payload.put("textContent", textBody);
		if (replyToEmail != null && !replyToEmail.isBlank()) {
			payload.put("replyTo", Map.of("email", replyToEmail));
		}
		return HttpRequest.newBuilder(BREVO_SEND_URI)
				.timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
				.header("Accept", "application/json")
				.header("Content-Type", "application/json")
				.header("api-key", properties.getBrevoApiKey())
				.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
				.build();
	}

	private HttpRequest buildResendRequest(
			String recipientEmail,
			String subject,
			String htmlBody,
			String textBody,
			String replyToEmail
	) throws IOException {
		String fromHeader = properties.getFromName() + " <" + properties.getFromAddress() + ">";
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("from", fromHeader);
		payload.put("to", List.of(recipientEmail));
		payload.put("subject", subject);
		payload.put("html", htmlBody);
		payload.put("text", textBody);
		if (replyToEmail != null && !replyToEmail.isBlank()) {
			payload.put("reply_to", replyToEmail);
		}
		return HttpRequest.newBuilder(RESEND_SEND_URI)
				.timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
				.header("Accept", "application/json")
				.header("Content-Type", "application/json")
				.header("Authorization", "Bearer " + properties.getResendApiKey())
				.POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
				.build();
	}

	static String sanitizeHeaderText(String raw, int maxLen) {
		if (raw == null) return "";
		StringBuilder sb = new StringBuilder(Math.min(raw.length(), maxLen));
		for (int i = 0; i < raw.length() && sb.length() < maxLen; i++) {
			char ch = raw.charAt(i);
			if (ch == '\r' || ch == '\n' || ch < 0x20 || ch == 0x7F) {
				sb.append(' ');
			} else {
				sb.append(ch);
			}
		}
		return sb.toString().replaceAll("\\s+", " ").trim();
	}

	static String sanitizeBodyText(String raw, int maxLen) {
		if (raw == null) return "";
		StringBuilder sb = new StringBuilder(Math.min(raw.length(), maxLen));
		for (int i = 0; i < raw.length() && sb.length() < maxLen; i++) {
			char ch = raw.charAt(i);
			if (ch == '\n' || ch == '\r' || ch == '\t' || (ch >= 0x20 && ch != 0x7F)) {
				sb.append(ch);
			}
		}
		return sb.toString().trim();
	}

	private String escapeHtml(String value) {
		return value
				.replace("&", "&amp;")
				.replace("<", "&lt;")
				.replace(">", "&gt;")
				.replace("\"", "&quot;")
				.replace("'", "&#39;");
	}
}
