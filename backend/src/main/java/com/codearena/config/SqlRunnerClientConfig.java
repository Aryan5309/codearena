package com.codearena.config;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Configures the dedicated server-side {@link RestClient} for the isolated remote {@code sql-runner}
 * strictly when {@code app.sql-runner.enabled=true}. Mirrors {@link Judge0ClientConfig}.
 *
 * <p>Fails fast at startup if {@code SQL_RUNNER_BASE_URL} or {@code SQL_RUNNER_INTERNAL_TOKEN}
 * is missing when enabled.
 */
@Configuration
@ConditionalOnProperty(prefix = "app.sql-runner", name = "enabled", havingValue = "true")
public class SqlRunnerClientConfig {

	public static final String TOKEN_HEADER = "X-Sql-Runner-Token";

	@Bean
	@Qualifier("sqlRunnerRestClient")
	public RestClient sqlRunnerRestClient(RestClient.Builder restClientBuilder, SqlRunnerProperties properties) {
		if (properties.getBaseUrl() == null || properties.getBaseUrl().isBlank()) {
			throw new IllegalStateException("SQL_RUNNER_BASE_URL must be configured when SQL_RUNNER_ENABLED=true.");
		}
		if (properties.getInternalToken() == null || properties.getInternalToken().isBlank()) {
			throw new IllegalStateException("SQL_RUNNER_INTERNAL_TOKEN must be configured when SQL_RUNNER_ENABLED=true.");
		}

		String normalizedBaseUrl = properties.getBaseUrl().trim();
		while (normalizedBaseUrl.endsWith("/")) {
			normalizedBaseUrl = normalizedBaseUrl.substring(0, normalizedBaseUrl.length() - 1);
		}

		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofMillis(Math.max(500, Math.min(properties.getConnectTimeoutMs(), 5_000))));
		requestFactory.setReadTimeout(Duration.ofMillis(Math.max(1_000, Math.min(properties.getReadTimeoutMs(), 30_000))));

		return restClientBuilder
				.clone()
				.requestFactory(requestFactory)
				.baseUrl(normalizedBaseUrl)
				.defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE)
				.defaultHeader(TOKEN_HEADER, properties.getInternalToken())
				.build();
	}
}
