package com.codearena.service;

import com.codearena.config.AuthSessionProperties;
import com.codearena.entity.RefreshToken;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import com.codearena.service.RefreshTokenService.RefreshRotationResult;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.ResponseCookie;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import({
		AuthSessionProperties.class,
		RefreshTokenService.class,
		AdminAuditService.class,
		AdminUserService.class
})
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_refresh_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.cors.allowed-origins=http://localhost:5173"
})
class RefreshTokenPersistenceSqlIntegrationTest {

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private RefreshTokenRepository refreshTokenRepository;

	@Autowired
	private RefreshTokenService refreshTokenService;

	@Autowired
	private AdminUserService adminUserService;

	@Autowired
	private AuthSessionProperties properties;

	private User student;
	private User admin;

	@BeforeEach
	void setUp() {
		refreshTokenRepository.deleteAll();
		properties.setRefreshExpirationMs(604_800_000L);
		properties.setRememberMeExpirationMs(2_592_000_000L);
		properties.setRefreshRotationEnabled(true);

		admin = ensureUser("admin.refresh@codearena.local", "admin_refresh", "Admin User", UserRole.ADMIN, true);
		student = ensureUser("student.refresh@college.edu", "student_refresh", "Student User", UserRole.STUDENT, true);
		student.setActive(true);
		student = userRepository.save(student);
	}

	@Test
	void storesHashedTokenRotatesAndRejectsReuseByRevokingFamily() {
		ResponseCookie cookie1 = refreshTokenService.issueRefreshCookie(student, false);
		String raw1 = cookie1.getValue();
		assertThat(raw1).isNotBlank();
		assertThat(cookie1.isHttpOnly()).isTrue();

		// Raw token is never stored in DB; only SHA-256 hex digest is persisted
		String hash1 = RefreshTokenService.sha256Hex(raw1);
		assertThat(refreshTokenRepository.findByTokenHash(raw1)).isEmpty();
		RefreshToken stored1 = refreshTokenRepository.findByTokenHash(hash1).orElseThrow();
		assertThat(stored1.getRevokedAt()).isNull();

		// Rotation issues new token and marks old token revoked + replacedByTokenHash
		RefreshRotationResult rotated = refreshTokenService.rotateRefreshToken(raw1);
		String raw2 = rotated.cookie().getValue();
		assertThat(raw2).isNotBlank().isNotEqualTo(raw1);

		RefreshToken updated1 = refreshTokenRepository.findByTokenHash(hash1).orElseThrow();
		assertThat(updated1.getRevokedAt()).isNotNull();
		assertThat(updated1.getReplacedByTokenHash()).isEqualTo(RefreshTokenService.sha256Hex(raw2));

		// Reuse of old raw1 must fail AND revoke the replacement token raw2 in the same family
		assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken(raw1))
				.isInstanceOf(InvalidCredentialsException.class);

		assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken(raw2))
				.isInstanceOf(InvalidCredentialsException.class);
	}

	@Test
	void rejectsExpiredAndLoggedOutRefreshTokens() {
		ResponseCookie cookie = refreshTokenService.issueRefreshCookie(student, false);
		String raw = cookie.getValue();
		RefreshToken token = refreshTokenRepository.findByTokenHash(RefreshTokenService.sha256Hex(raw)).orElseThrow();

		// Expire token manually
		token.setExpiresAt(Instant.now().minusSeconds(10));
		refreshTokenRepository.save(token);

		assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken(raw))
				.isInstanceOf(InvalidCredentialsException.class)
				.hasMessageContaining("expired");

		// Logout revokes active session family
		ResponseCookie activeCookie = refreshTokenService.issueRefreshCookie(student, true);
		String activeRaw = activeCookie.getValue();
		refreshTokenService.revokeByRawToken(activeRaw);

		assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken(activeRaw))
				.isInstanceOf(InvalidCredentialsException.class)
				.hasMessageContaining("revoked");
	}

	@Test
	void deactivationRevokesActiveRefreshTokensAndBlocksRefresh() {
		ResponseCookie cookie = refreshTokenService.issueRefreshCookie(student, false);
		String raw = cookie.getValue();

		adminUserService.updateUserStatus(admin.getEmail(), student.getId(), false);

		assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken(raw))
				.isInstanceOf(InvalidCredentialsException.class)
				.hasMessageContaining("inactive");
	}

	@Test
	void concurrentRefreshAllowsAtMostOneWinnerAndNeverIssuesDuplicateActiveTokens() throws Exception {
		ResponseCookie cookie = refreshTokenService.issueRefreshCookie(student, false);
		String raw = cookie.getValue();
		String familyId = refreshTokenRepository
				.findByTokenHash(RefreshTokenService.sha256Hex(raw))
				.orElseThrow()
				.getFamilyId();

		ExecutorService pool = Executors.newFixedThreadPool(2);
		CountDownLatch ready = new CountDownLatch(2);
		CountDownLatch start = new CountDownLatch(1);
		List<Boolean> outcomes = Collections.synchronizedList(new ArrayList<>());

		try {
			List<Future<?>> futures = new ArrayList<>();
			for (int i = 0; i < 2; i++) {
				futures.add(pool.submit(() -> {
					ready.countDown();
					start.await();
					try {
						refreshTokenService.rotateRefreshToken(raw);
						outcomes.add(true);
					} catch (InvalidCredentialsException ex) {
						outcomes.add(false);
					}
					return null;
				}));
			}
			ready.await();
			start.countDown();
			for (Future<?> future : futures) {
				future.get();
			}
		} finally {
			pool.shutdownNow();
		}

		// One thread may succeed (and if the second thread ran after commit it fails & revokes family);
		// never should both threads succeed.
		long successCount = outcomes.stream().filter(Boolean::booleanValue).count();
		assertThat(successCount).isLessThanOrEqualTo(1L);

		long activeTokensInFamily = refreshTokenRepository.findByFamilyId(familyId).stream()
				.filter(rt -> rt.getRevokedAt() == null)
				.count();
		assertThat(activeTokensInFamily).isLessThanOrEqualTo(1L);
	}

	private User ensureUser(
			String email,
			String username,
			String fullName,
			UserRole role,
			boolean active
	) {
		return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
			User u = new User();
			u.setEmail(email);
			u.setUsername(username);
			u.setFullName(fullName);
			u.setPasswordHash("$2a$10$dummybcryptvaluefortestonly1234567890123456");
			u.setRole(role);
			u.setActive(active);
			u.setTotalXp(0);
			return userRepository.save(u);
		});
	}
}
