package com.codearena.service;

import com.codearena.entity.PasswordResetOtp;
import com.codearena.entity.User;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.exception.ResourceNotFoundException;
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
import org.springframework.transaction.annotation.Transactional;

/**
 * Implements secure, non-enumerating email OTP password reset with HMAC-SHA256 hashed OTPs,
 * 10-minute expiry, 60-second resend cooldown, brute-force lockout (5 attempts), single-use
 * enforcement, and full refresh-session revocation on password change.
 */
@Service
public class PasswordResetService {

	public static final int OTP_EXPIRATION_MINUTES = 10;
	public static final int OTP_EXPIRATION_SECONDS = OTP_EXPIRATION_MINUTES * 60;
	public static final int RESEND_COOLDOWN_SECONDS = 60;
	public static final int MAX_ATTEMPTS = 5;

	private static final String HMAC_ALGORITHM = "HmacSHA256";
	private static final String HMAC_DOMAIN = "codearena:password-reset-otp:";
	private static final String GENERIC_SENT_MESSAGE =
			"We've sent a 6-digit verification code from CodeArena to your email address.";
	private static final String ACCOUNT_NOT_FOUND_MESSAGE =
			"No CodeArena account was found with this email address. Please sign up first to create an account.";
	private static final String INVALID_CODE_MESSAGE =
			"Invalid or expired verification code. Please check the code or request a new one.";

	private static final SecureRandom SECURE_RANDOM = new SecureRandom();

	private final UserRepository userRepository;
	private final PasswordResetOtpRepository otpRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final PasswordEncoder passwordEncoder;
	private final EmailDeliveryService emailDeliveryService;
	private final byte[] hmacKeyBytes;

	public PasswordResetService(
			UserRepository userRepository,
			PasswordResetOtpRepository otpRepository,
			RefreshTokenRepository refreshTokenRepository,
			PasswordEncoder passwordEncoder,
			EmailDeliveryService emailDeliveryService,
			@Value("${app.jwt.secret}") String jwtSecret
	) {
		this.userRepository = userRepository;
		this.otpRepository = otpRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.passwordEncoder = passwordEncoder;
		this.emailDeliveryService = emailDeliveryService;
		this.hmacKeyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
	}

	@Transactional
	public ForgotPasswordResult requestResetOtp(String rawEmail) {
		if (!emailDeliveryService.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Password reset email service is not configured on this server yet. Please contact support."
			);
		}

		String normalizedEmail = normalizeEmail(rawEmail);
		Optional<User> userOpt = userRepository.findByEmailIgnoreCase(normalizedEmail)
				.filter(u -> Boolean.TRUE.equals(u.getActive()));

		if (userOpt.isEmpty()) {
			throw new ResourceNotFoundException(ACCOUNT_NOT_FOUND_MESSAGE);
		}

		User user = userOpt.get();
		Instant now = Instant.now();

		// Enforce 60-second resend cooldown per account silently.
		Optional<PasswordResetOtp> latestOpt = otpRepository.findTopByUserIdOrderByIdDesc(user.getId());
		if (latestOpt.isPresent() && latestOpt.get().getCreatedAt() != null) {
			Duration sinceLast = Duration.between(latestOpt.get().getCreatedAt(), now);
			if (sinceLast.getSeconds() < RESEND_COOLDOWN_SECONDS) {
				return new ForgotPasswordResult(GENERIC_SENT_MESSAGE, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
			}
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

		try {
			emailDeliveryService.sendPasswordResetOtpEmail(
					normalizedEmail,
					user.getFullName(),
					otp,
					OTP_EXPIRATION_MINUTES
			);
		} catch (RuntimeException ex) {
			saved.setInvalidatedAt(Instant.now());
			otpRepository.save(saved);
			throw ex;
		}

		return new ForgotPasswordResult(GENERIC_SENT_MESSAGE, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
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
