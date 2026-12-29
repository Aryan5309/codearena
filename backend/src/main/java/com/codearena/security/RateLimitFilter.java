package com.codearena.security;

import com.codearena.config.RateLimitProperties;
import com.codearena.dto.ApiErrorResponse;
import com.codearena.security.RateLimitingService.RateLimitDecision;
import com.codearena.security.RateLimitingService.RateLimitPolicy;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Applies separated rate limits to authentication endpoints (keyed by client IP) and
 * code-execution endpoints (keyed by authenticated student identity).
 */
public class RateLimitFilter extends OncePerRequestFilter {

	private static final Pattern RUN_PATH_PATTERN = Pattern.compile("^/api/problems/[^/]+/run$");
	private static final Pattern SUBMIT_PATH_PATTERN = Pattern.compile("^/api/problems/[^/]+/submit$");
	private static final Pattern SQL_RUN_PATH_PATTERN = Pattern.compile("^/api/sql/challenges/[^/]+/run$");
	private static final Pattern SQL_SUBMIT_PATH_PATTERN = Pattern.compile("^/api/sql/challenges/[^/]+/submit$");
	private static final Pattern MCQ_SUBMIT_PATH_PATTERN = Pattern.compile("^/api/mcq/questions/[^/]+/submit$");
	private static final Pattern MCQ_ATTEMPT_SUBMIT_PATH_PATTERN = Pattern.compile("^/api/mcq/attempts/[^/]+/submit$");

	private final RateLimitingService rateLimitingService;
	private final RateLimitProperties properties;
	private final ObjectMapper objectMapper;

	public RateLimitFilter(
			RateLimitingService rateLimitingService,
			RateLimitProperties properties,
			ObjectMapper objectMapper
	) {
		this.rateLimitingService = rateLimitingService;
		this.properties = properties;
		this.objectMapper = objectMapper;
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain filterChain
	) throws ServletException, IOException {
		if (!properties.isEnabled()) {
			filterChain.doFilter(request, response);
			return;
		}

		String method = request.getMethod();
		String path = resolveApplicationPath(request);
		RateLimitPolicy policy;
		if (HttpMethod.GET.matches(method) && "/api/auth/check-username".equals(path)) {
			policy = RateLimitPolicy.AUTH_CHECK_USERNAME;
		} else if (HttpMethod.POST.matches(method)) {
			policy = resolvePolicy(path);
		} else {
			filterChain.doFilter(request, response);
			return;
		}
		if (policy == null) {
			filterChain.doFilter(request, response);
			return;
		}

		String clientKey = resolveClientKey(policy, request);
		if (clientKey == null) {
			// Unauthenticated execution requests proceed to AuthorizationFilter to receive HTTP 401.
			filterChain.doFilter(request, response);
			return;
		}

		RateLimitDecision decision = rateLimitingService.tryConsume(policy, clientKey);
		if (decision.allowed()) {
			response.setHeader("X-RateLimit-Remaining", String.valueOf(decision.remainingTokens()));
			filterChain.doFilter(request, response);
			return;
		}

		writeTooManyRequests(response, policy, decision.retryAfterSeconds());
	}

	private RateLimitPolicy resolvePolicy(String path) {
		if ("/api/auth/login".equals(path)) {
			return RateLimitPolicy.AUTH_LOGIN;
		}
		if ("/api/auth/register".equals(path) || "/api/auth/register/request-otp".equals(path)) {
			return RateLimitPolicy.AUTH_REGISTER;
		}
		if ("/api/auth/register/verify-otp".equals(path)) {
			return RateLimitPolicy.AUTH_REGISTER_VERIFY_OTP;
		}
		if ("/api/support/contact".equals(path)) {
			return RateLimitPolicy.SUPPORT_CONTACT;
		}
		if ("/api/auth/forgot-password".equals(path)) {
			return RateLimitPolicy.AUTH_FORGOT_PASSWORD;
		}
		if ("/api/auth/reset-password".equals(path)) {
			return RateLimitPolicy.AUTH_RESET_PASSWORD;
		}
		if ("/api/auth/refresh".equals(path)) {
			return RateLimitPolicy.AUTH_REFRESH;
		}
		if ("/api/auth/logout".equals(path)) {
			return RateLimitPolicy.AUTH_LOGOUT;
		}
		if (RUN_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.EXECUTION_RUN;
		}
		if (SUBMIT_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.EXECUTION_SUBMIT;
		}
		if (SQL_RUN_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.SQL_RUN;
		}
		if (SQL_SUBMIT_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.SQL_SUBMIT;
		}
		if (MCQ_SUBMIT_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.MCQ_SUBMIT;
		}
		if ("/api/mcq/attempts".equals(path)) {
			return RateLimitPolicy.MCQ_ATTEMPT_CREATE;
		}
		if (MCQ_ATTEMPT_SUBMIT_PATH_PATTERN.matcher(path).matches()) {
			return RateLimitPolicy.MCQ_ATTEMPT_SUBMIT;
		}
		if ("/api/diagnostics/java".equals(path)) {
			return RateLimitPolicy.DIAGNOSTICS_JAVA;
		}
		return null;
	}

	private String resolveClientKey(RateLimitPolicy policy, HttpServletRequest request) {
		if (policy == RateLimitPolicy.EXECUTION_RUN
				|| policy == RateLimitPolicy.EXECUTION_SUBMIT
				|| policy == RateLimitPolicy.SQL_RUN
				|| policy == RateLimitPolicy.SQL_SUBMIT
				|| policy == RateLimitPolicy.MCQ_SUBMIT
				|| policy == RateLimitPolicy.MCQ_ATTEMPT_CREATE
				|| policy == RateLimitPolicy.MCQ_ATTEMPT_SUBMIT) {
			Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
			if (authentication == null
					|| !authentication.isAuthenticated()
					|| authentication instanceof AnonymousAuthenticationToken
					|| authentication.getName() == null
					|| authentication.getName().isBlank()) {
				return null;
			}
			return "user:" + authentication.getName().trim().toLowerCase(Locale.ROOT);
		}
		return "ip:" + resolveClientIp(request);
	}

	private String resolveClientIp(HttpServletRequest request) {
		return ClientIpResolver.resolveClientIp(request, properties);
	}

	private String resolveApplicationPath(HttpServletRequest request) {
		String servletPath = request.getServletPath();
		if (servletPath != null && !servletPath.isEmpty()) {
			return servletPath;
		}
		String requestUri = request.getRequestURI();
		String contextPath = request.getContextPath();
		if (contextPath != null && !contextPath.isEmpty() && requestUri.startsWith(contextPath)) {
			return requestUri.substring(contextPath.length());
		}
		return requestUri;
	}

	private void writeTooManyRequests(
			HttpServletResponse response,
			RateLimitPolicy policy,
			long retryAfterSeconds
	) throws IOException {
		response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
		response.setHeader("X-RateLimit-Remaining", "0");

		String unit = retryAfterSeconds == 1 ? "second" : "seconds";
		ApiErrorResponse payload = new ApiErrorResponse(
				HttpStatus.TOO_MANY_REQUESTS.value(),
				HttpStatus.TOO_MANY_REQUESTS.getReasonPhrase(),
				policy.getRejectionPrefix() + " Please try again in " + retryAfterSeconds + " " + unit + "."
		);
		objectMapper.writeValue(response.getOutputStream(), payload);
	}
}
