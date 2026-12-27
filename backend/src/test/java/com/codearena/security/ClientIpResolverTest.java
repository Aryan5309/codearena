package com.codearena.security;

import com.codearena.config.RateLimitProperties;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ClientIpResolverTest {

	@Test
	void directRequestIgnoresForwardingHeadersWhenTrustDisabled() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(false);
		props.setTrustedProxies(List.of("10.0.0.0/8"));

		MockHttpServletRequest req = new MockHttpServletRequest();
		req.setRemoteAddr("10.0.1.5");
		req.addHeader("X-Forwarded-For", "198.51.100.10");
		req.addHeader("X-Envoy-External-Address", "198.51.100.20");

		assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("10.0.1.5");
	}

	@Test
	void trustEnabledWithEmptyTrustedProxiesFailsClosed() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Envoy-External-Address");
		props.setTrustedProxies(List.of());

		MockHttpServletRequest req = new MockHttpServletRequest();
		req.setRemoteAddr("203.0.113.9");
		req.addHeader("X-Envoy-External-Address", "198.51.100.55");

		assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("203.0.113.9");
	}

	@Test
	void untrustedRemoteAddrCannotSpoofForwardingHeaders() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Forwarded-For");
		props.setTrustedProxies(List.of("10.0.0.0/8"));

		MockHttpServletRequest req = new MockHttpServletRequest();
		req.setRemoteAddr("203.0.113.44");
		req.addHeader("X-Forwarded-For", "198.51.100.1");

		assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("203.0.113.44");
	}

	@Test
	void forwardedForWalksRightToLeftAndBlocksSpoofedLeftmostAddress() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Forwarded-For");
		props.setTrustedProxies(List.of("10.0.0.0/8", "172.16.0.0/12"));

		MockHttpServletRequest req = new MockHttpServletRequest();
		req.setRemoteAddr("10.0.9.1");
		// Attacker prepended spoofed 1.2.3.4; real client appended by Northflank/proxy is 198.51.100.77
		req.addHeader("X-Forwarded-For", "1.2.3.4, 198.51.100.77, 172.16.0.10");

		assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("198.51.100.77");
	}

	@Test
	void multipleForwardedForHeaderLinesAreEvaluatedInOrderRightToLeft() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Forwarded-For");
		props.setTrustedProxies(List.of("10.0.0.0/8"));

		MockHttpServletRequest req = new MockHttpServletRequest();
		req.setRemoteAddr("10.0.9.1");
		req.addHeader("X-Forwarded-For", "1.2.3.4");
		req.addHeader("X-Forwarded-For", "198.51.100.88, 10.0.2.2");

		assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("198.51.100.88");
	}

	@Test
	void malformedForwardedForHopRejectsChainAndFallsBackToRemoteAddr() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Forwarded-For");
		props.setTrustedProxies(List.of("10.0.0.0/8"));

		for (String badValue : List.of(
				"evil.example.com, 10.0.2.2",
				"999.999.999.999, 10.0.2.2",
				"198.51.100.5:8080, 10.0.2.2",
				", 10.0.2.2"
		)) {
			MockHttpServletRequest req = new MockHttpServletRequest();
			req.setRemoteAddr("10.0.9.1");
			req.addHeader("X-Forwarded-For", badValue);

			assertThat(ClientIpResolver.resolveClientIp(req, props)).isEqualTo("10.0.9.1");
		}
	}

	@Test
	void envoyExternalAddressAcceptsSingleValidIpAndRejectsListsOrMalformedValues() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Envoy-External-Address");
		props.setTrustedProxies(List.of("10.0.0.0/8", "fd00::/8"));

		MockHttpServletRequest validV4 = new MockHttpServletRequest();
		validV4.setRemoteAddr("10.0.9.1");
		validV4.addHeader("X-Envoy-External-Address", "203.0.113.55");
		assertThat(ClientIpResolver.resolveClientIp(validV4, props)).isEqualTo("203.0.113.55");

		MockHttpServletRequest validV6 = new MockHttpServletRequest();
		validV6.setRemoteAddr("fd00::1");
		validV6.addHeader("X-Envoy-External-Address", "2001:db8::42");
		assertThat(ClientIpResolver.resolveClientIp(validV6, props)).isEqualTo("2001:db8:0:0:0:0:0:42");

		MockHttpServletRequest spoofedList = new MockHttpServletRequest();
		spoofedList.setRemoteAddr("10.0.9.1");
		spoofedList.addHeader("X-Envoy-External-Address", "1.2.3.4, 203.0.113.55");
		assertThat(ClientIpResolver.resolveClientIp(spoofedList, props)).isEqualTo("10.0.9.1");

		MockHttpServletRequest duplicateHeaders = new MockHttpServletRequest();
		duplicateHeaders.setRemoteAddr("10.0.9.1");
		duplicateHeaders.addHeader("X-Envoy-External-Address", "1.2.3.4");
		duplicateHeaders.addHeader("X-Envoy-External-Address", "203.0.113.55");
		assertThat(ClientIpResolver.resolveClientIp(duplicateHeaders, props)).isEqualTo("10.0.9.1");
	}

	@Test
	void missingForwardedHeaderFromTrustedProxyFallsBackToRemoteAddr() {
		RateLimitProperties props = new RateLimitProperties();
		props.setTrustForwardedHeaders(true);
		props.setForwardedHeaderName("X-Forwarded-For");
		props.setTrustedProxies(List.of("10.0.0.0/8"));

		MockHttpServletRequest missingXff = new MockHttpServletRequest();
		missingXff.setRemoteAddr("10.0.9.1");
		assertThat(ClientIpResolver.resolveClientIp(missingXff, props)).isEqualTo("10.0.9.1");

		props.setForwardedHeaderName("X-Envoy-External-Address");
		MockHttpServletRequest missingEnvoy = new MockHttpServletRequest();
		missingEnvoy.setRemoteAddr("10.0.9.1");
		assertThat(ClientIpResolver.resolveClientIp(missingEnvoy, props)).isEqualTo("10.0.9.1");
	}

	@Test
	void rateLimitPropertiesRejectsInvalidHeaderNameAndInvalidCidr() {
		RateLimitProperties badHeader = new RateLimitProperties();
		badHeader.setForwardedHeaderName("X-Spoofable-Custom");
		assertThatThrownBy(badHeader::validate)
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("forwarded-header-name");

		RateLimitProperties badCidr = new RateLimitProperties();
		badCidr.setTrustedProxies(List.of("10.0.0.0/33"));
		assertThatThrownBy(badCidr::validate)
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("trusted-proxies");
	}
}
