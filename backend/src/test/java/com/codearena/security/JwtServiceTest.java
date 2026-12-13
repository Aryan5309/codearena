package com.codearena.security;

import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

	private static final String TEST_SECRET = "codearena-unit-test-secret-key-at-least-32-bytes";

	@Test
	void generateAndValidateTokenSucceedsForValidUser() {
		JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);
		User user = buildStudent(7L, "rohan@college.edu");

		String token = jwtService.generateToken(user);
		Claims claims = jwtService.parseAndValidateToken(token);

		assertThat(claims.getSubject()).isEqualTo("rohan@college.edu");
		assertThat(claims.get("uid", Long.class)).isEqualTo(7L);
		assertThat(claims.get("role", String.class)).isEqualTo("STUDENT");
	}

	@Test
	void parseThrowsOnExpiredToken() {
		JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);
		String expiredToken = Jwts.builder()
				.subject("rohan@college.edu")
				.issuedAt(new Date(System.currentTimeMillis() - 120_000L))
				.expiration(new Date(System.currentTimeMillis() - 60_000L))
				.signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
				.compact();

		assertThatThrownBy(() -> jwtService.parseAndValidateToken(expiredToken))
				.isInstanceOf(ExpiredJwtException.class);
	}

	@Test
	void parseThrowsOnTamperedSignatureOrMalformedToken() {
		JwtService jwtService = new JwtService(TEST_SECRET, 60_000L);
		JwtService otherKeyService = new JwtService("another-completely-different-32-byte-secret-key", 60_000L);

		String foreignToken = otherKeyService.generateToken(buildStudent(7L, "rohan@college.edu"));

		assertThatThrownBy(() -> jwtService.parseAndValidateToken(foreignToken))
				.isInstanceOf(JwtException.class);
		assertThatThrownBy(() -> jwtService.parseAndValidateToken("not.a.jwt"))
				.isInstanceOf(JwtException.class);
	}

	@Test
	void constructorRejectsMissingShortSecretAndNonPositiveExpiration() {
		assertThatThrownBy(() -> new JwtService("", 60_000L))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new JwtService("too-short", 60_000L))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new JwtService(TEST_SECRET, 0L))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new JwtService(TEST_SECRET, -1_000L))
				.isInstanceOf(IllegalStateException.class);
	}

	private User buildStudent(Long id, String email) {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", id);
		user.setEmail(email);
		user.setUsername("rohan");
		user.setFullName("Rohan Sharma");
		user.setRole(UserRole.STUDENT);
		return user;
	}
}
