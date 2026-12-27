package com.codearena.service.sql.runner;

import com.codearena.config.SqlRunnerProperties;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionUnavailableException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Production HTTP implementation of {@link SqlRunnerClient} communicating strictly with the
 * standalone remote {@code sql-runner} service. Active only when {@code app.sql-runner.enabled=true}.
 *
 * <p>Security rules:
 * <ul>
 *   <li>Never logs tokens, credentials, or raw student SQL payloads.</li>
 *   <li>Never falls back to TiDB, Judge0, or any mock executor.</li>
 *   <li>Returns sanitized errors without exposing internal hostnames or stack traces.</li>
 * </ul>
 */
@Component
@ConditionalOnProperty(prefix = "app.sql-runner", name = "enabled", havingValue = "true")
public class HttpSqlRunnerClient implements SqlRunnerClient {

	private static final Logger log = LoggerFactory.getLogger(HttpSqlRunnerClient.class);

	static final String EXECUTE_PATH = "/internal/sql/execute";
	static final String VALIDATE_PATH = "/internal/sql/validate";
	static final String HEALTH_PATH = "/internal/sql/health";

	private final RestClient restClient;
	private final SqlRunnerProperties properties;
	private final ObjectMapper objectMapper;

	public HttpSqlRunnerClient(
			@Qualifier("sqlRunnerRestClient") RestClient restClient,
			SqlRunnerProperties properties
	) {
		this.restClient = Objects.requireNonNull(restClient, "restClient must not be null.");
		this.properties = Objects.requireNonNull(properties, "properties must not be null.");
		this.objectMapper = new ObjectMapper()
				.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
				.disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
	}

	@Override
	public SqlRunnerExecuteResponse execute(SqlRunnerExecuteRequest request) {
		Objects.requireNonNull(request, "request must not be null.");
		ensureConfigured();
		return postForExecuteResponse(EXECUTE_PATH, request, request.correlationId());
	}

	@Override
	public SqlRunnerExecuteResponse validateReferenceSolution(SqlRunnerValidateRequest request) {
		Objects.requireNonNull(request, "request must not be null.");
		ensureConfigured();
		return postForExecuteResponse(VALIDATE_PATH, request, request.correlationId());
	}

	@Override
	public SqlRunnerHealthResponse checkHealth() {
		ensureConfigured();
		try {
			String body = restClient.get()
					.uri(HEALTH_PATH)
					.retrieve()
					.body(String.class);
			if (body == null || body.isBlank()) {
				throw new ExecutionUnavailableException("SQL runner health response was empty.");
			}
			return objectMapper.readValue(body, SqlRunnerHealthResponse.class);
		} catch (ExecutionUnavailableException ex) {
			throw ex;
		} catch (RestClientResponseException ex) {
			log.warn("SQL runner health check returned HTTP {}", ex.getStatusCode().value());
			throw new ExecutionUnavailableException("SQL runner service is currently unavailable.");
		} catch (ResourceAccessException ex) {
			log.warn("SQL runner health check failed due to connectivity/timeout");
			throw new ExecutionUnavailableException("SQL runner service is currently unavailable.");
		} catch (Exception ex) {
			log.warn("SQL runner health check returned unreadable payload");
			throw new ExecutionUnavailableException("SQL runner service returned an invalid response.");
		}
	}

	private SqlRunnerExecuteResponse postForExecuteResponse(String path, Object payload, String correlationId) {
		try {
			String body = restClient.post()
					.uri(path)
					.contentType(MediaType.APPLICATION_JSON)
					.body(payload)
					.retrieve()
					.body(String.class);
			if (body == null || body.isBlank()) {
				throw new ExecutionUnavailableException("SQL runner returned an empty response.");
			}
			return objectMapper.readValue(body, SqlRunnerExecuteResponse.class);
		} catch (ExecutionUnavailableException ex) {
			throw ex;
		} catch (RestClientResponseException ex) {
			int code = ex.getStatusCode().value();
			if (code == 429) {
				long retryAfter = parseRetryAfterSeconds(ex);
				throw new ExecutionRateLimitedException(
						"SQL execution sandbox is temporarily at capacity. Please try again shortly.",
						retryAfter
				);
			}
			if (code == 401 || code == 403) {
				log.warn("SQL runner rejected internal authentication (HTTP {}) for correlationId={}", code, correlationId);
				return new SqlRunnerExecuteResponse(
						correlationId,
						SqlRunnerExecutionStatus.AUTH_FAILED,
						List.of(),
						0L,
						false,
						"AUTH_FAILED",
						"SQL runner authentication failed."
				);
			}
			if (code == 400) {
				log.warn("SQL runner rejected invalid request (HTTP 400) for correlationId={}", correlationId);
				throw new IllegalArgumentException("SQL runner rejected the request as invalid.");
			}
			log.warn("SQL runner returned HTTP {} for correlationId={}", code, correlationId);
			throw new ExecutionUnavailableException("SQL execution sandbox is currently unavailable.");
		} catch (ResourceAccessException ex) {
			log.warn("SQL runner unreachable or timed out for correlationId={}", correlationId);
			throw new ExecutionUnavailableException("SQL execution sandbox timed out or is unreachable.");
		} catch (Exception ex) {
			log.warn("SQL runner returned malformed response for correlationId={}", correlationId);
			throw new ExecutionUnavailableException("SQL execution sandbox returned an invalid response.");
		}
	}

	private void ensureConfigured() {
		if (!properties.isEnabled()) {
			throw new ExecutionUnavailableException("SQL execution sandbox is currently disabled.");
		}
		if (properties.getBaseUrl() == null || properties.getBaseUrl().isBlank()
				|| properties.getInternalToken() == null || properties.getInternalToken().isBlank()) {
			throw new ExecutionUnavailableException("SQL execution sandbox is not properly configured.");
		}
	}

	private long parseRetryAfterSeconds(RestClientResponseException ex) {
		try {
			String header = ex.getResponseHeaders() != null
					? ex.getResponseHeaders().getFirst("Retry-After")
					: null;
			if (header != null && !header.isBlank()) {
				return Math.max(1L, Long.parseLong(header.trim()));
			}
		} catch (NumberFormatException ignored) {
			// Fall back to safe default retry delay.
		}
		return 2L;
	}
}
