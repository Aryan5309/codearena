package com.codearena.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EmailHeaderSanitizationTest {

	@Test
	void sanitizeHeaderTextStripsCrlfAndControlCharsToPreventHeaderInjection() {
		String injected = "Help\r\nBcc: attacker@evil.example\nContent-Type: text/html\u0000";
		String cleaned = EmailDeliveryService.sanitizeHeaderText(injected, 150);
		assertThat(cleaned).doesNotContain("\r", "\n", "\u0000");
		assertThat(cleaned).isEqualTo("Help Bcc: attacker@evil.example Content-Type: text/html");
	}

	@Test
	void sanitizeBodyTextPreservesNewlinesAndStripsControlChars() {
		String raw = "Line 1\nLine 2\u0000\u0007";
		assertThat(EmailDeliveryService.sanitizeBodyText(raw, 4000)).isEqualTo("Line 1\nLine 2");
	}
}
