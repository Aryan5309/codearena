package com.codearena.service;

import com.codearena.entity.PasswordResetOtp;
import com.codearena.entity.User;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.repository.PasswordResetOtpRepository;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Implements secure, non-enumerating email OTP password reset with HMAC-SHA256 hashed OTPs,
 * 10-minute expiry, 60-second resend cooldown, per-account hourly/daily send caps,
 * brute-force lockout (5 attempts), single-use enforcement, and full refresh-session revocation
 * on password change.
 */
@Service
public class PasswordResetService {

	public static final int OTP_EXPIRATION_MINUTES = 10;
	public static final int OTP_EXPIRATION_SECONDS = OTP_EXPIRATION_MINUTES * 60;
	public static final int RESEND_COOLDOWN_SECONDS = 60;
	public static final int MAX_ATTEMPTS = 5;
	public static final int MAX_OTP_PER_HOUR = 5;
	public static final int MAX_OTP_PER_DAY = 10;

	private static final String HMAC_ALGORITHM = "HmacSHA256";
	private static final String HMAC_DOMAIN = "codearena:password-reset-otp:";
	private static final String GENERIC_SENT_MESSAGE =
			"If an active account exists for that email address, we've sent a 6-digit verification code from CodeArena.";
	private static final String INVALID_CODE_MESSAGE =
			"Invalid or expired verification code. Please check the code or request a new one.";

	private static final SecureRandom SECURE_RANDOM = new SecureRandom();

	private final UserRepository userRepository;
	private final PasswordResetOtpRepository otpRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final PasswordEncoder passwordEncoder;
	private final EmailDeliveryService emailDeliveryService;
	private final byte[] hmacKeyBytes;
	private final TransactionTemplate writeTx;

	public PasswordResetService(
			UserRepository userRepository,
			PasswordResetOtpRepository otpRepository,
			RefreshTokenRepository refreshTokenRepository,
			PasswordEncoder passwordEncoder,
			EmailDeliveryService emailDeliveryService,
			@Value("${app.jwt.secret}") String jwtSecret,
			PlatformTransactionManager transactionManager
	) {
		this.userRepository = userRepository;
		this.otpRepository = otpRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.passwordEncoder = passwordEncoder;
		this.emailDeliveryService = emailDeliveryService;
		this.hmacKeyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	/**
	 * Deliberately NOT annotated {@code @Transactional} so the outbound HTTPS email call never
	 * holds a HikariCP database connection open. Short {@code REQUIRES_NEW} transactions handle
	 * user-row locking, cooldown/quota checks, OTP creation, and rollback-on-send-failure.
	 */
	public ForgotPasswordResult requestResetOtp(String rawEmail) {
		if (!emailDeliveryService.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Password reset email service is not configured on this server yet. Please contact support."
			);
		}

		String normalizedEmail = normalizeEmail(rawEmail);
		PendingOtpDispatch dispatch = writeTx.execute(status -> prepareResetOtp(normalizedEmail));
		if (dispatch == null) {
			return new ForgotPasswordResult(GENERIC_SENT_MESSAGE, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
		}

		try {
			emailDeliveryService.sendPasswordResetOtpEmail(
					normalizedEmail,
					dispatch.fullName(),
					dispatch.otp(),
					OTP_EXPIRATION_MINUTES
			);
		} catch (RuntimeException ex) {
			writeTx.executeWithoutResult(status -> otpRepository.findById(dispatch.otpRecordId())
					.ifPresent(record -> {
						if (record.getUsedAt() == null && record.getInvalidatedAt() == null) {
							record.setInvalidatedAt(Instant.now());
							otpRepository.save(record);
						}
					}));
			throw ex;
		}

		return new ForgotPasswordResult(GENERIC_SENT_MESSAGE, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
	}

	private PendingOtpDispatch prepareResetOtp(String normalizedEmail) {
		Optional<User> userOpt = userRepository.findByEmailIgnoreCase(normalizedEmail)
				.filter(u -> Boolean.TRUE.equals(u.getActive()));
		if (userOpt.isEmpty()) {
			// Non-enumerating: return silently with generic 200 OK response.
			return null;
		}

		// Lock the active user row so concurrent forgot-password requests cannot bypass cooldown/caps.
		User user = userRepository.findActiveByIdForUpdate(userOpt.get().getId()).orElse(null);
		if (user == null) {
			return null;
		}

		Instant now = Instant.now();

		// Enforce 60-second resend cooldown per account silently.
		Optional<PasswordResetOtp> latestOpt = otpRepository.findTopByUserIdOrderByIdDesc(user.getId());
		if (latestOpt.isPresent() && latestOpt.get().getCreatedAt() != null) {
			Duration sinceLast = Duration.between(latestOpt.get().getCreatedAt(), now);
			if (sinceLast.getSeconds() < RESEND_COOLDOWN_SECONDS) {
				return null;
			}
		}

		// Enforce per-account hourly and daily OTP email caps silently to prevent email bombing/quota exhaustion.
		long sentLastHour = otpRepository.countByUserIdAndCreatedAtAfter(user.getId(), now.minus(Duration.ofHours(1)));
		long sentLastDay = otpRepository.countByUserIdAndCreatedAtAfter(user.getId(), now.minus(Duration.ofHours(24)));
		if (sentLastHour >= MAX_OTP_PER_HOUR || sentLastDay >= MAX_OTP_PER_DAY) {
			return null;
		}

		otpRepository.invalidateActiveByUserId(user.getId(), now);

		String otp = generateSixDigitOtp();
		PasswordResetOtp record = new PasswordResetOtp();
		record.setUser(user);
		record.setEmail(normalizedEmail);
		record.setOtpHash(hashOtp(user.getId(), normalizedEmail, otp));
		record.setAttempts(0);
		record.setExpiresAt(now.plusSeconds(OTP_EXPIRATION_SECONDS));
		PasswordResetOtp saved = otpRepository.save(record);

		return new PendingOtpDispatch(saved.getId(), user.getFullName(), otp);
	}

	private record PendingOtpDispatch(Long otpRecordId, String fullName, String otp) {
	}

	@Transactional(noRollbackFor = IllegalArgumentException.class)
	public void resetPasswordWithOtp(String rawEmail, String rawOtp, String newPassword) {
		String normalizedEmail = normalizeEmail(rawEmail);
		String trimmedOtp = rawOtp == null ? "" : rawOtp.trim();

		List<PasswordResetOtp> activeList = otpRepository.findActiveByEmailForUpdate(
				normalizedEmail,
				PageRequest.of(0, 1)
		);
		if (activeList.isEmpty()) {
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		PasswordResetOtp otpRecord = activeList.get(0);
		Instant now = Instant.now();

		if (otpRecord.getExpiresAt() == null || !otpRecord.getExpiresAt().isAfter(now)) {
			otpRecord.setInvalidatedAt(now);
			otpRepository.save(otpRecord);
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		User user = otpRecord.getUser();
		if (user == null || !Boolean.TRUE.equals(user.getActive())) {
			otpRecord.setInvalidatedAt(now);
			otpRepository.save(otpRecord);
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		String expectedHash = otpRecord.getOtpHash();
		String candidateHash = hashOtp(user.getId(), normalizedEmail, trimmedOtp);
		boolean matches = MessageDigest.isEqual(
				expectedHash.getBytes(StandardCharsets.UTF_8),
				candidateHash.getBytes(StandardCharsets.UTF_8)
		);

		if (!matches) {
			int nextAttempts = otpRecord.getAttempts() + 1;
			otpRecord.setAttempts(nextAttempts);
			if (nextAttempts >= MAX_ATTEMPTS) {
				otpRecord.setInvalidatedAt(now);
			}
			otpRepository.save(otpRecord);
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		otpRecord.setUsedAt(now);
		otpRepository.save(otpRecord);
		otpRepository.invalidateActiveByUserId(user.getId(), now);

		user.setPasswordHash(passwordEncoder.encode(newPassword));
		userRepository.save(user);

		// Immediately revoke all existing refresh sessions across all devices/tabs.
		refreshTokenRepository.revokeAllActiveByUserId(user.getId(), now);
	}

	private String normalizeEmail(String rawEmail) {
		return rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
	}

	private String generateSixDigitOtp() {
		return String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
	}

	public String hashOtp(Long userId, String normalizedEmail, String otp) {
		try {
			Mac mac = Mac.getInstance(HMAC_ALGORITHM);
			mac.init(new SecretKeySpec(hmacKeyBytes, HMAC_ALGORITHM));
			String input = HMAC_DOMAIN + userId + ":" + normalizedEmail + ":" + otp;
			byte[] raw = mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(raw);
		} catch (NoSuchAlgorithmException | InvalidKeyException ex) {
			throw new IllegalStateException("HMAC-SHA256 unavailable for OTP hashing.", ex);
		}
	}

	public record ForgotPasswordResult(String message, int expiresInSeconds, int resendCooldownSeconds) {
	}
}
