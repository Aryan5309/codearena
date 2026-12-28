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
 * Configures the dedicated server-side {@link RestClient} for the OneCompiler API when
 * {@code judge0.enabled=true} and {@code app.execution.provider=onecompiler}.
 */
@Configuration
@ConditionalOnExpression("${judge0.enabled:false} && '${app.execution.provider:judge0}'.equalsIgnoreCase('onecompiler')")
public class OneCompilerClientConfig {

	@Bean
	@Qualifier("oneCompilerRestClient")
	public RestClient oneCompilerRestClient(
			RestClient.Builder restClientBuilder,
			OneCompilerProperties properties
	) {
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(Duration.ofMillis(Math.max(1000, properties.getConnectTimeoutMs())));
		requestFactory.setReadTimeout(Duration.ofMillis(Math.max(1000, properties.getReadTimeoutMs())));

		RestClient.Builder builder = restClientBuilder
				.clone()
				.requestFactory(requestFactory)
				.defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE)
				.defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE);

		if (properties.getBaseUrl() != null && !properties.getBaseUrl().isBlank()) {
			String normalizedBaseUrl = properties.getBaseUrl().trim();
			while (normalizedBaseUrl.endsWith("/")) {
				normalizedBaseUrl = normalizedBaseUrl.substring(0, normalizedBaseUrl.length() - 1);
			}
			builder.baseUrl(normalizedBaseUrl);
		}

		if (properties.getApiKey() != null && !properties.getApiKey().isBlank()) {
			builder.defaultHeader("X-API-Key", properties.getApiKey().trim());
		}

		return builder.build();
	}
}
