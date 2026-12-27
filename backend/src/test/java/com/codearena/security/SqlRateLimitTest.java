package com.codearena.security;

import com.codearena.config.RateLimitProperties;
import com.codearena.config.RateLimitProperties.EndpointLimit;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;

class SqlRateLimitTest {

	private RateLimitProperties props(long sqlRunCap, long sqlSubmitCap) {
		RateLimitProperties props = new RateLimitProperties();
		props.setEnabled(true);
		props.setSqlRun(new EndpointLimit(sqlRunCap, sqlRunCap, 60));
		props.setSqlSubmit(new EndpointLimit(sqlSubmitCap, sqlSubmitCap, 60));
		return props;
	}

	private void setAuthUser(String email) {
		SecurityContextHolder.getContext().setAuthentication(
				new UsernamePasswordAuthenticationToken(email, null, List.of(new SimpleGrantedAuthority("ROLE_STUDENT")))
		);
	}

	@Test
	void enforcesSeparateSqlRunAndSqlSubmitLimitsPerAuthenticatedUser() throws Exception {
		RateLimitFilter filter = new RateLimitFilter(new RateLimitingService(props(2, 1)), props(2, 1), new ObjectMapper());
		try {
			setAuthUser("alice@codearena.edu");
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/run", null)).isEqualTo(200);
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/run", null)).isEqualTo(200);
			// Third run hits 429 even if spoofed userId parameter is supplied.
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/run", "99999")).isEqualTo(429);

			// SQL_SUBMIT has its own separate bucket.
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/submit", null)).isEqualTo(200);
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/submit", null)).isEqualTo(429);

			// Normal challenge browsing GET is NOT rate-limited.
			assertThat(invoke(filter, "GET", "/api/sql/challenges", null)).isEqualTo(200);

			// Different authenticated user gets an independent bucket.
			setAuthUser("bob@codearena.edu");
			assertThat(invoke(filter, "POST", "/api/sql/challenges/select-all/run", null)).isEqualTo(200);
		} finally {
			SecurityContextHolder.clearContext();
		}
	}

	@Test
	void enforcesSqlRateLimitUnderConcurrentRequests() throws Exception {
		RateLimitingService service = new RateLimitingService(props(3, 2));
		int total = 10;
		ExecutorService pool = Executors.newFixedThreadPool(total);
		CountDownLatch ready = new CountDownLatch(total);
		CountDownLatch start = new CountDownLatch(1);
		AtomicInteger allowed = new AtomicInteger();
		AtomicInteger rejected = new AtomicInteger();

		try {
			List<Future<?>> futures = new java.util.ArrayList<>();
			for (int i = 0; i < total; i++) {
				futures.add(pool.submit(() -> {
					ready.countDown();
					try {
						start.await();
					} catch (InterruptedException e) {
						Thread.currentThread().interrupt();
					}
					if (service.tryConsume(RateLimitingService.RateLimitPolicy.SQL_RUN, "user:race@codearena.edu").allowed()) {
						allowed.incrementAndGet();
					} else {
						rejected.incrementAndGet();
					}
				}));
			}
			ready.await();
			start.countDown();
			for (Future<?> f : futures) {
				f.get();
			}
			assertThat(allowed.get()).isEqualTo(3);
			assertThat(rejected.get()).isEqualTo(7);
		} finally {
			pool.shutdownNow();
		}
	}

	private int invoke(RateLimitFilter filter, String method, String uri, String spoofedUserId) throws Exception {
		MockHttpServletRequest req = new MockHttpServletRequest(method, uri);
		req.setServletPath(uri);
		if (spoofedUserId != null) {
			req.setParameter("userId", spoofedUserId);
			req.addHeader("X-User-Id", spoofedUserId);
		}
		MockHttpServletResponse res = new MockHttpServletResponse();
		filter.doFilter(req, res, (r, s) -> {});
		return res.getStatus();
	}
}
