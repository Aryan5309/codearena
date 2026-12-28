package com.codearena.config;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Configures the dedicated server-side {@link RestClient} for Judge0 CE when {@code judge0.enabled=true}.
 * Uses environment-configured base URL, optional auth headers, and strict connect/read timeouts.
 */
@Configuration
@ConditionalOnExpression("${judge0.enabled:false} && '${app.execution.provider:judge0}'.equalsIgnoreCase('judge0')")
public class Judge0ClientConfig {

	@Bean
	@Qualifier("judge0RestClient")
	public RestClient judge0RestClient(RestClient.Builder restClientBuilder, Judge0Properties properties) {
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofMillis(Math.max(1000, properties.getConnectTimeoutMs())));
		requestFactory.setReadTimeout(Duration.ofMillis(Math.max(1000, properties.getReadTimeoutMs())));

		RestClient.Builder builder = restClientBuilder
				.clone()
				.requestFactory(requestFactory)
				.defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE);

		if (properties.getBaseUrl() != null && !properties.getBaseUrl().isBlank()) {
			String normalizedBaseUrl = properties.getBaseUrl().trim();
			while (normalizedBaseUrl.endsWith("/")) {
				normalizedBaseUrl = normalizedBaseUrl.substring(0, normalizedBaseUrl.length() - 1);
			}
			builder.baseUrl(normalizedBaseUrl);
		}

		if (isPresent(properties.getApiKeyHeader()) && isPresent(properties.getApiKey())) {
			builder.defaultHeader(properties.getApiKeyHeader().trim(), properties.getApiKey().trim());
		}
		if (isPresent(properties.getApiHostHeader()) && isPresent(properties.getApiHost())) {
			builder.defaultHeader(properties.getApiHostHeader().trim(), properties.getApiHost().trim());
		}

		return builder.build();
	}

	private boolean isPresent(String value) {
		return value != null && !value.isBlank();
	}
}
