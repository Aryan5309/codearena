package com.codearena.sqlrunner.security;

import com.codearena.sqlrunner.config.SqlRunnerProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Protects every {@code /internal/sql/**} endpoint (including {@code /health}) with constant-time
 * shared-token verification via {@code X-Sql-Runner-Token}.
 *
 * <p>Security rules:
 * <ul>
 *   <li>Reads token solely from {@code SQL_RUNNER_INTERNAL_TOKEN} (via {@link SqlRunnerProperties}).</li>
 *   <li>Fails closed with HTTP {@code 503} if the server token is missing or blank.</li>
 *   <li>Uses {@link MessageDigest#isEqual(byte[], byte[])} for constant-time comparison.</li>
 *   <li>Never logs header values or configured tokens.</li>
 * </ul>
 */
@Component
public class InternalTokenAuthFilter extends OncePerRequestFilter {

	public static final String TOKEN_HEADER = "X-Sql-Runner-Token";

	private final SqlRunnerProperties properties;
	private final ObjectMapper objectMapper;

	public InternalTokenAuthFilter(SqlRunnerProperties properties, ObjectMapper objectMapper) {
		this.properties = properties;
		this.objectMapper = objectMapper;
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain filterChain
	) throws ServletException, IOException {
		String configured = properties.getInternalToken();
		if (configured == null || configured.isBlank()) {
			writeError(
					response,
					HttpStatus.SERVICE_UNAVAILABLE,
					"RUNNER_AUTH_NOT_CONFIGURED",
					"SQL runner internal authentication token is not configured."
			);
			return;
		}

		String supplied = request.getHeader(TOKEN_HEADER);
		if (supplied == null || supplied.isBlank() || !tokensMatchConstantTime(configured, supplied)) {
			writeError(
					response,
					HttpStatus.UNAUTHORIZED,
					"AUTH_FAILED",
					"Valid X-Sql-Runner-Token header is required."
			);
			return;
		}

		filterChain.doFilter(request, response);
	}

	/**
	 * Constant-time token comparison using {@link MessageDigest#isEqual(byte[], byte[])}.
	 */
	public static boolean tokensMatchConstantTime(String expected, String supplied) {
		if (expected == null || supplied == null || expected.isEmpty() || supplied.isEmpty()) {
			return false;
		}
		byte[] expectedBytes = expected.getBytes(StandardCharsets.UTF_8);
		byte[] suppliedBytes = supplied.getBytes(StandardCharsets.UTF_8);
		return MessageDigest.isEqual(expectedBytes, suppliedBytes);
	}

	private void writeError(
			HttpServletResponse response,
			HttpStatus status,
			String code,
			String message
	) throws IOException {
		response.setStatus(status.value());
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		objectMapper.writeValue(
				response.getOutputStream(),
				Map.of(
						"status", status.value(),
						"errorCode", code,
						"message", message
				)
		);
	}
}
