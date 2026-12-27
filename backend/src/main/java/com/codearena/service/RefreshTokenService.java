package com.codearena.service;

import com.codearena.config.AuthSessionProperties;
import com.codearena.entity.RefreshToken;
import com.codearena.entity.User;
import com.codearena.exception.CsrfValidationException;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages persisted refresh tokens (SHA-256 hashed), HttpOnly cookies, rotation with reuse
 * detection, logout revocation, and origin/CSRF verification for cookie endpoints.
 */
@Service
public class RefreshTokenService {

	private static final int TOKEN_BYTE_LENGTH = 32;
	private static final SecureRandom SECURE_RANDOM = new SecureRandom();

	private final RefreshTokenRepository refreshTokenRepository;
	private final UserRepository userRepository;
	private final AuthSessionProperties properties;
	private final List<String> allowedOrigins;

	public RefreshTokenService(
			RefreshTokenRepository refreshTokenRepository,
			UserRepository userRepository,
			AuthSessionProperties properties,
			@Value("${app.cors.allowed-origins:http://localhost:5173}") String[] allowedOrigins
	) {
		this.refreshTokenRepository = refreshTokenRepository;
		this.userRepository = userRepository;
		this.properties = properties;
		this.allowedOrigins = Arrays.stream(allowedOrigins)
				.map(String::trim)
				.filter(s -> !s.isEmpty())
				.map(s -> s.toLowerCase(Locale.ROOT))
				.toList();
	}

	@Transactional
	public ResponseCookie issueRefreshCookieForEmail(String email, boolean rememberMe) {
		User user = userRepository.findByEmailIgnoreCase(email)
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new InvalidCredentialsException("Account is inactive or unavailable."));
		return issueRefreshCookie(user, rememberMe);
	}

	@Transactional
	public ResponseCookie issueRefreshCookie(User user, boolean rememberMe) {
		long ttlMs = resolveTtlMs(rememberMe);
		Instant now = Instant.now();
		String rawToken = generateRawToken();

		RefreshToken entity = new RefreshToken();
		entity.setUser(user);
		entity.setTokenHash(sha256Hex(rawToken));
		entity.setFamilyId(UUID.randomUUID().toString());
		entity.setRememberMe(rememberMe);
		entity.setExpiresAt(now.plusMillis(ttlMs));
		entity.setLastUsedAt(now);
		refreshTokenRepository.save(entity);

		return buildRefreshCookie(rawToken, Duration.ofMillis(ttlMs));
	}

	@Transactional(noRollbackFor = InvalidCredentialsException.class)
	public RefreshRotationResult rotateRefreshToken(String rawRefreshToken) {
		if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
			throw new InvalidCredentialsException("Refresh session is missing or invalid.");
		}

		String incomingHash = sha256Hex(rawRefreshToken.trim());
		RefreshToken existing = refreshTokenRepository.findByTokenHashForUpdate(incomingHash)
				.orElseThrow(() -> new InvalidCredentialsException("Refresh session is invalid or expired."));

		Instant now = Instant.now();
		User user = existing.getUser();
		if (user == null || !Boolean.TRUE.equals(user.getActive())) {
			if (user != null && user.getId() != null) {
				refreshTokenRepository.revokeAllActiveByUserId(user.getId(), now);
			}
			throw new InvalidCredentialsException("Account is inactive or unavailable.");
		}

		if (existing.getRevokedAt() != null) {
			// Reuse of a revoked or already-rotated token invalidates the entire session family.
			refreshTokenRepository.revokeAllActiveByFamilyId(existing.getFamilyId(), now);
			throw new InvalidCredentialsException("Refresh session has been revoked. Please sign in again.");
		}

		if (!existing.getExpiresAt().isAfter(now)) {
			existing.setRevokedAt(now);
			refreshTokenRepository.save(existing);
			throw new InvalidCredentialsException("Refresh session has expired. Please sign in again.");
		}

		boolean rememberMe = Boolean.TRUE.equals(existing.getRememberMe());
		long ttlMs = resolveTtlMs(rememberMe);
		existing.setLastUsedAt(now);

		if (properties.isRefreshRotationEnabled()) {
			String nextRawToken = generateRawToken();
			String nextHash = sha256Hex(nextRawToken);
			existing.setRevokedAt(now);
			existing.setReplacedByTokenHash(nextHash);
			refreshTokenRepository.save(existing);

			RefreshToken replacement = new RefreshToken();
			replacement.setUser(user);
			replacement.setTokenHash(nextHash);
			replacement.setFamilyId(existing.getFamilyId());
			replacement.setRememberMe(rememberMe);
			replacement.setExpiresAt(now.plusMillis(ttlMs));
			replacement.setLastUsedAt(now);
			refreshTokenRepository.save(replacement);

			return new RefreshRotationResult(user, buildRefreshCookie(nextRawToken, Duration.ofMillis(ttlMs)));
		}

		refreshTokenRepository.save(existing);
		Duration remaining = Duration.between(now, existing.getExpiresAt());
		return new RefreshRotationResult(user, buildRefreshCookie(rawRefreshToken.trim(), remaining));
	}

	@Transactional
	public void revokeByRawToken(String rawRefreshToken) {
		if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
			return;
		}
		String hash = sha256Hex(rawRefreshToken.trim());
		refreshTokenRepository.findByTokenHash(hash).ifPresent(token ->
				refreshTokenRepository.revokeAllActiveByFamilyId(token.getFamilyId(), Instant.now())
		);
	}

	public ResponseCookie buildClearedRefreshCookie() {
		return ResponseCookie.from(properties.getRefreshCookieName(), "")
				.httpOnly(true)
				.secure(properties.isCookieSecure())
				.sameSite(properties.getCookieSameSite())
				.path(properties.getRefreshCookiePath())
				.maxAge(0)
				.build();
	}

	public String extractRefreshTokenFromRequest(HttpServletRequest request) {
		if (request == null || request.getCookies() == null) {
			return null;
		}
		String targetName = properties.getRefreshCookieName();
		for (Cookie cookie : request.getCookies()) {
			if (cookie != null && targetName.equals(cookie.getName())) {
				return cookie.getValue();
			}
		}
		return null;
	}

	public void verifyCsrfRequest(HttpServletRequest request) {
		if (request == null) {
			throw new CsrfValidationException("Missing HTTP request context.");
		}

		String origin = request.getHeader("Origin");
		if (origin != null && !origin.isBlank()) {
			if (!isAllowedOrigin(origin)) {
				throw new CsrfValidationException("Untrusted request origin.");
			}
		} else {
			String referer = request.getHeader("Referer");
			if (referer != null && !referer.isBlank()) {
				String refererOrigin = extractOriginFromUri(referer);
				if (refererOrigin == null || !isAllowedOrigin(refererOrigin)) {
					throw new CsrfValidationException("Untrusted request referer.");
				}
			}
		}

		if (properties.isCsrfHeaderRequired()) {
			String requestedWith = request.getHeader("X-Requested-With");
			if (requestedWith == null || requestedWith.isBlank()) {
				throw new CsrfValidationException("Missing required CSRF verification header.");
			}
		}
	}

	private boolean isAllowedOrigin(String candidate) {
		String normalized = candidate.trim().toLowerCase(Locale.ROOT);
		return allowedOrigins.contains(normalized);
	}

	private String extractOriginFromUri(String uriString) {
		try {
			URI uri = URI.create(uriString.trim());
			if (uri.getScheme() == null || uri.getHost() == null) {
				return null;
			}
			int port = uri.getPort();
			return port > 0
					? uri.getScheme() + "://" + uri.getHost() + ":" + port
					: uri.getScheme() + "://" + uri.getHost();
		} catch (IllegalArgumentException ex) {
			return null;
		}
	}

	private long resolveTtlMs(boolean rememberMe) {
		return rememberMe ? properties.getRememberMeExpirationMs() : properties.getRefreshExpirationMs();
	}

	private ResponseCookie buildRefreshCookie(String rawToken, Duration maxAge) {
		return ResponseCookie.from(properties.getRefreshCookieName(), rawToken)
				.httpOnly(true)
				.secure(properties.isCookieSecure())
				.sameSite(properties.getCookieSameSite())
				.path(properties.getRefreshCookiePath())
				.maxAge(maxAge.isNegative() ? Duration.ZERO : maxAge)
				.build();
	}

	private String generateRawToken() {
		byte[] bytes = new byte[TOKEN_BYTE_LENGTH];
		SECURE_RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	public static String sha256Hex(String rawToken) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(hashed);
		} catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
		}
	}

	public record RefreshRotationResult(User user, ResponseCookie cookie) {
	}
}
