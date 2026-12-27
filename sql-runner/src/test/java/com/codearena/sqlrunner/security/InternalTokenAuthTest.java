package com.codearena.sqlrunner.security;

import com.codearena.sqlrunner.config.SqlRunnerProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class InternalTokenAuthTest {

	@Test
	void constantTimeComparisonMatchesExactTokensAndRejectsDifferences() {
		assertThat(InternalTokenAuthFilter.tokensMatchConstantTime("secret-abc", "secret-abc")).isTrue();
		assertThat(InternalTokenAuthFilter.tokensMatchConstantTime("secret-abc", "secret-abd")).isFalse();
		assertThat(InternalTokenAuthFilter.tokensMatchConstantTime("secret-abc", "secret-ab")).isFalse();
		assertThat(InternalTokenAuthFilter.tokensMatchConstantTime("", "")).isFalse();
		assertThat(InternalTokenAuthFilter.tokensMatchConstantTime("secret", null)).isFalse();
	}

	@Test
	void filterFailsClosedWith503WhenServerTokenMissing() throws Exception {
		SqlRunnerProperties props = new SqlRunnerProperties();
		props.setInternalToken("");
		InternalTokenAuthFilter filter = new InternalTokenAuthFilter(props, new ObjectMapper());

		MockHttpServletRequest req = new MockHttpServletRequest("GET", "/internal/sql/health");
		req.addHeader(InternalTokenAuthFilter.TOKEN_HEADER, "anything");
		MockHttpServletResponse res = new MockHttpServletResponse();
		AtomicBoolean proceeded = new AtomicBoolean(false);

		filter.doFilter(req, res, (r, s) -> proceeded.set(true));
		assertThat(res.getStatus()).isEqualTo(503);
		assertThat(proceeded.get()).isFalse();
	}

	@Test
	void filterRejectsMissingBlankAndInvalidTokensAndAllowsValidToken() throws Exception {
		SqlRunnerProperties props = new SqlRunnerProperties();
		props.setInternalToken("valid-internal-token-32-chars-min");
		InternalTokenAuthFilter filter = new InternalTokenAuthFilter(props, new ObjectMapper());

		// Missing
		MockHttpServletResponse resMissing = new MockHttpServletResponse();
		AtomicBoolean proceeded = new AtomicBoolean(false);
		filter.doFilter(new MockHttpServletRequest("POST", "/internal/sql/execute"), resMissing, (r, s) -> proceeded.set(true));
		assertThat(resMissing.getStatus()).isEqualTo(401);
		assertThat(proceeded.get()).isFalse();

		// Blank
		MockHttpServletRequest reqBlank = new MockHttpServletRequest("POST", "/internal/sql/execute");
		reqBlank.addHeader(InternalTokenAuthFilter.TOKEN_HEADER, "   ");
		MockHttpServletResponse resBlank = new MockHttpServletResponse();
		filter.doFilter(reqBlank, resBlank, (r, s) -> proceeded.set(true));
		assertThat(resBlank.getStatus()).isEqualTo(401);

		// Invalid
		MockHttpServletRequest reqWrong = new MockHttpServletRequest("GET", "/internal/sql/health");
		reqWrong.addHeader(InternalTokenAuthFilter.TOKEN_HEADER, "wrong-token");
		MockHttpServletResponse resWrong = new MockHttpServletResponse();
		filter.doFilter(reqWrong, resWrong, (r, s) -> proceeded.set(true));
		assertThat(resWrong.getStatus()).isEqualTo(401);
		assertThat(resWrong.getContentAsString()).doesNotContain("valid-internal-token");

		// Valid
		MockHttpServletRequest reqValid = new MockHttpServletRequest("GET", "/internal/sql/health");
		reqValid.addHeader(InternalTokenAuthFilter.TOKEN_HEADER, "valid-internal-token-32-chars-min");
		MockHttpServletResponse resValid = new MockHttpServletResponse();
		filter.doFilter(reqValid, resValid, (r, s) -> proceeded.set(true));
		assertThat(resValid.getStatus()).isEqualTo(200);
		assertThat(proceeded.get()).isTrue();
	}
}
