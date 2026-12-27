package com.codearena.service.sql.runner;

import com.codearena.config.SqlRunnerClientConfig;
import com.codearena.config.SqlRunnerProperties;
import com.codearena.entity.SqlChallengeMode;
import com.codearena.exception.ExecutionRateLimitedException;
import com.codearena.exception.ExecutionUnavailableException;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class HttpSqlRunnerClientTest {

	private static final String BASE_URL = "http://sql-runner.internal:8081";
	private static final String TOKEN = "test-shared-secret-token-32-chars";

	private SqlRunnerProperties enabledProps() {
		SqlRunnerProperties props = new SqlRunnerProperties();
		props.setEnabled(true);
		props.setBaseUrl(BASE_URL);
		props.setInternalToken(TOKEN);
		props.setConnectTimeoutMs(2000);
		props.setReadTimeoutMs(10000);
		return props;
	}

	private SqlRunnerExecuteRequest sampleRequest() {
		return new SqlRunnerExecuteRequest(
				"corr-http-1",
				"select-all",
				SqlChallengeMode.QUERY,
				"SELECT id, salary FROM emp;",
				"CREATE TABLE emp (id BIGINT, salary DECIMAL(10,2));",
				2000,
				500,
				262144,
				List.of(new SqlRunnerTestCasePayload(1L, 0, "INSERT INTO emp VALUES (1, 10.50);", null))
		);
	}

	private record ClientHarness(HttpSqlRunnerClient client, MockRestServiceServer server) {
	}

	private ClientHarness buildHarness(SqlRunnerProperties props) {
		RestClient.Builder builder = RestClient.builder()
				.baseUrl(BASE_URL)
				.defaultHeader(SqlRunnerClientConfig.TOKEN_HEADER, TOKEN)
				.defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE);
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		HttpSqlRunnerClient client = new HttpSqlRunnerClient(builder.build(), props);
		return new ClientHarness(client, server);
	}

	@Test
	void configFailsFastWhenEnabledWithoutUrlOrToken() {
		SqlRunnerClientConfig config = new SqlRunnerClientConfig();
		SqlRunnerProperties missingUrl = enabledProps();
		missingUrl.setBaseUrl("");
		assertThatThrownBy(() -> config.sqlRunnerRestClient(RestClient.builder(), missingUrl))
				.isInstanceOf(IllegalStateException.class);

		SqlRunnerProperties missingToken = enabledProps();
		missingToken.setInternalToken("  ");
		assertThatThrownBy(() -> config.sqlRunnerRestClient(RestClient.builder(), missingToken))
				.isInstanceOf(IllegalStateException.class);
	}

	@Test
	void sendsAuthHeaderAndParsesTypedBigDecimalResponse() {
		ClientHarness h = buildHarness(enabledProps());
		h.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andExpect(method(HttpMethod.POST))
				.andExpect(header(SqlRunnerClientConfig.TOKEN_HEADER, TOKEN))
				.andRespond(withSuccess("""
						{
						  "correlationId": "corr-http-1",
						  "status": "SUCCEEDED",
						  "results": [
						    {
						      "testCaseId": 1,
						      "orderIndex": 0,
						      "status": "SUCCEEDED",
						      "columns": [{"name":"id","sqlType":"BIGINT","nullable":false},{"name":"salary","sqlType":"DECIMAL","nullable":true}],
						      "rows": [[1, 10.50], [2, null]],
						      "executionTimeMs": 12,
						      "truncated": false,
						      "errorCode": null,
						      "errorMessage": null
						    }
						  ],
						  "totalExecutionTimeMs": 12,
						  "truncated": false,
						  "errorCode": null,
						  "errorMessage": null
						}
						""", MediaType.APPLICATION_JSON));

		SqlRunnerExecuteResponse res = h.client().execute(sampleRequest());
		h.server().verify();
		assertThat(res.status()).isEqualTo(SqlRunnerExecutionStatus.SUCCEEDED);
		assertThat(res.results().get(0).rows().get(0).get(1)).isEqualTo(new BigDecimal("10.50"));
		assertThat(res.results().get(0).rows().get(1).get(1)).isNull();
	}

	@Test
	void handlesAuthFailureRateLimitUnavailableTimeoutAndMalformedJsonSafely() {
		// 401 -> AUTH_FAILED
		ClientHarness authFail = buildHarness(enabledProps());
		authFail.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andRespond(withStatus(HttpStatus.UNAUTHORIZED));
		SqlRunnerExecuteResponse authRes = authFail.client().execute(sampleRequest());
		assertThat(authRes.status()).isEqualTo(SqlRunnerExecutionStatus.AUTH_FAILED);
		assertThat(authRes.errorMessage()).doesNotContain(TOKEN);

		// 429 -> ExecutionRateLimitedException with Retry-After
		ClientHarness rateLimit = buildHarness(enabledProps());
		HttpHeaders headers = new HttpHeaders();
		headers.set(HttpHeaders.RETRY_AFTER, "7");
		rateLimit.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).headers(headers));
		assertThatThrownBy(() -> rateLimit.client().execute(sampleRequest()))
				.isInstanceOf(ExecutionRateLimitedException.class)
				.satisfies(ex -> assertThat(((ExecutionRateLimitedException) ex).getRetryAfterSeconds()).isEqualTo(7L));

		// 503 -> ExecutionUnavailableException
		ClientHarness down = buildHarness(enabledProps());
		down.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
		assertThatThrownBy(() -> down.client().execute(sampleRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageNotContaining(TOKEN)
				.hasMessageNotContaining(BASE_URL);

		// Timeout / network failure -> ExecutionUnavailableException
		ClientHarness timeout = buildHarness(enabledProps());
		timeout.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andRespond(req -> {
					throw new ResourceAccessException("Read timed out to http://secret-internal:8081");
				});
		assertThatThrownBy(() -> timeout.client().execute(sampleRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageNotContaining("secret-internal");

		// Malformed JSON -> ExecutionUnavailableException
		ClientHarness malformed = buildHarness(enabledProps());
		malformed.server().expect(requestTo(BASE_URL + "/internal/sql/execute"))
				.andRespond(withSuccess("{corrupt-json", MediaType.APPLICATION_JSON));
		assertThatThrownBy(() -> malformed.client().execute(sampleRequest()))
				.isInstanceOf(ExecutionUnavailableException.class);
	}

	@Test
	void refusesExecutionWhenDisabledFlagSetEvenIfClientInvokedDirectly() {
		SqlRunnerProperties disabled = enabledProps();
		disabled.setEnabled(false);
		ClientHarness h = buildHarness(disabled);
		assertThatThrownBy(() -> h.client().execute(sampleRequest()))
				.isInstanceOf(ExecutionUnavailableException.class)
				.hasMessageContaining("disabled");
	}
}
