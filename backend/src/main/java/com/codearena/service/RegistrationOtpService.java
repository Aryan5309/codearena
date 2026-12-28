package com.codearena.service;

import com.codearena.dto.AuthResponse;
import com.codearena.dto.RegisterRequest;
import com.codearena.entity.PendingRegistration;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.repository.PendingRegistrationRepository;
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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Manages two-step student registration via email OTP.
 *
 * <p>No active {@link User} row is created until the student successfully verifies the 6-digit
 * OTP. Pending rows store only BCrypt-hashed passwords and HMAC-SHA256-hashed OTPs.
 * Outbound HTTPS email delivery executes strictly outside database transactions.
 */
@Service
public class RegistrationOtpService {

	public static final int OTP_EXPIRATION_MINUTES = 10;
	public static final int OTP_EXPIRATION_SECONDS = OTP_EXPIRATION_MINUTES * 60;
	public static final int RESEND_COOLDOWN_SECONDS = 60;
	public static final int MAX_ATTEMPTS = 5;
	public static final int MAX_OTP_PER_HOUR = 5;
	public static final int MAX_OTP_PER_DAY = 10;

	private static final String HMAC_ALGORITHM = "HmacSHA256";
	private static final String HMAC_DOMAIN = "codearena:registration-otp:";
	private static final String SENT_MESSAGE =
			"We've sent a verification code to your email address.";
	private static final String INVALID_CODE_MESSAGE =
			"Invalid or expired verification code. Please check the code or request a new one.";

	private static final SecureRandom SECURE_RANDOM = new SecureRandom();

	private final UserRepository userRepository;
	private final PendingRegistrationRepository pendingRepository;
	private final PasswordEncoder passwordEncoder;
	private final EmailDeliveryService emailDeliveryService;
	private final AuthService authService;
	private final byte[] hmacKeyBytes;
	private final TransactionTemplate writeTx;

	public RegistrationOtpService(
			UserRepository userRepository,
			PendingRegistrationRepository pendingRepository,
			PasswordEncoder passwordEncoder,
			EmailDeliveryService emailDeliveryService,
			AuthService authService,
			@Value("${app.jwt.secret}") String jwtSecret,
			PlatformTransactionManager transactionManager
	) {
		this.userRepository = userRepository;
		this.pendingRepository = pendingRepository;
		this.passwordEncoder = passwordEncoder;
		this.emailDeliveryService = emailDeliveryService;
		this.authService = authService;
		this.hmacKeyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
		this.writeTx = new TransactionTemplate(transactionManager);
		this.writeTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	/**
	 * Validates registration fields, persists a BCrypt-hashed pending record with an
	 * HMAC-SHA256 OTP hash, and sends the verification email outside any DB transaction.
	 */
	public RegistrationOtpResult requestRegistrationOtp(RegisterRequest request) {
		if (!emailDeliveryService.isEnabled()) {
			throw new ExecutionUnavailableException(
					"Registration verification email service is not configured on this server yet. Please contact support."
			);
		}

		String normalizedName = request.fullName().trim();
		String normalizedUsername = request.username().trim();
		String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
		String passwordHash = passwordEncoder.encode(request.password());

		PendingDispatch dispatch = writeTx.execute(status -> {
			if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
				throw new DuplicateResourceException("An account with this email already exists.");
			}
			if (userRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
				throw new DuplicateResourceException("Username already exists");
			}

			Instant now = Instant.now();
			Optional<PendingRegistration> latestOpt =
					pendingRepository.findTopByEmailIgnoreCaseOrderByIdDesc(normalizedEmail);
			if (latestOpt.isPresent()
					&& latestOpt.get().getVerifiedAt() == null
					&& latestOpt.get().getInvalidatedAt() == null
					&& latestOpt.get().getCreatedAt() != null) {
				Duration sinceLast = Duration.between(latestOpt.get().getCreatedAt(), now);
				if (sinceLast.getSeconds() < RESEND_COOLDOWN_SECONDS) {
					return null;
				}
			}

			long sentLastHour = pendingRepository.countByEmailIgnoreCaseAndCreatedAtAfter(
					normalizedEmail, now.minus(Duration.ofHours(1))
			);
			long sentLastDay = pendingRepository.countByEmailIgnoreCaseAndCreatedAtAfter(
					normalizedEmail, now.minus(Duration.ofHours(24))
			);
			if (sentLastHour >= MAX_OTP_PER_HOUR || sentLastDay >= MAX_OTP_PER_DAY) {
				throw new com.codearena.exception.ExecutionRateLimitedException(
						"Too many verification code requests for this email. Please try again later.",
						300L
				);
			}

			pendingRepository.invalidateActiveByEmail(normalizedEmail, now);

			String otp = generateSixDigitOtp();
			PendingRegistration record = new PendingRegistration();
			record.setFullName(normalizedName);
			record.setUsername(normalizedUsername);
			record.setEmail(normalizedEmail);
			record.setPasswordHash(passwordHash);
			record.setOtpHash(hashOtp(normalizedEmail, otp));
			record.setAttempts(0);
			record.setExpiresAt(now.plusSeconds(OTP_EXPIRATION_SECONDS));
			PendingRegistration saved = pendingRepository.save(record);

			return new PendingDispatch(saved.getId(), normalizedName, normalizedEmail, otp);
		});

		if (dispatch == null) {
			return new RegistrationOtpResult(SENT_MESSAGE, normalizedEmail, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
		}

		try {
			emailDeliveryService.sendRegistrationOtpEmail(
					dispatch.email(),
					dispatch.fullName(),
					dispatch.otp(),
					OTP_EXPIRATION_MINUTES
			);
		} catch (RuntimeException ex) {
			writeTx.executeWithoutResult(status -> pendingRepository.findById(dispatch.pendingId())
					.ifPresent(record -> {
						if (record.getVerifiedAt() == null && record.getInvalidatedAt() == null) {
							record.setInvalidatedAt(Instant.now());
							pendingRepository.save(record);
						}
					}));
			throw ex;
		}

		return new RegistrationOtpResult(SENT_MESSAGE, normalizedEmail, OTP_EXPIRATION_SECONDS, RESEND_COOLDOWN_SECONDS);
	}

	/**
	 * Verifies the 6-digit OTP under a pessimistic lock, re-checks email/username uniqueness,
	 * creates the active {@code STUDENT} user account using the pre-hashed password, and returns
	 * an authenticated {@link AuthResponse}.
	 */
	@Transactional(noRollbackFor = IllegalArgumentException.class)
	public AuthResponse verifyRegistrationOtp(String rawEmail, String rawOtp) {
		String normalizedEmail = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
		String trimmedOtp = rawOtp == null ? "" : rawOtp.trim();

		List<PendingRegistration> activeList = pendingRepository.findActiveByEmailForUpdate(
				normalizedEmail, PageRequest.of(0, 1)
		);
		if (activeList.isEmpty()) {
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		PendingRegistration pending = activeList.get(0);
		Instant now = Instant.now();

		if (pending.getExpiresAt() == null || !pending.getExpiresAt().isAfter(now)) {
			pending.setInvalidatedAt(now);
			pendingRepository.save(pending);
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		String expectedHash = pending.getOtpHash();
		String candidateHash = hashOtp(normalizedEmail, trimmedOtp);
		boolean matches = MessageDigest.isEqual(
				expectedHash.getBytes(StandardCharsets.UTF_8),
				candidateHash.getBytes(StandardCharsets.UTF_8)
		);

		if (!matches) {
			int nextAttempts = pending.getAttempts() + 1;
			pending.setAttempts(nextAttempts);
			if (nextAttempts >= MAX_ATTEMPTS) {
				pending.setInvalidatedAt(now);
			}
			pendingRepository.save(pending);
			throw new IllegalArgumentException(INVALID_CODE_MESSAGE);
		}

		if (userRepository.existsByEmailIgnoreCase(pending.getEmail())) {
			pending.setInvalidatedAt(now);
			pendingRepository.save(pending);
			throw new DuplicateResourceException("An account with this email already exists.");
		}
		if (userRepository.existsByUsernameIgnoreCase(pending.getUsername())) {
			pending.setInvalidatedAt(now);
			pendingRepository.save(pending);
			throw new DuplicateResourceException("Username already exists");
		}

		User user = new User();
		user.setFullName(pending.getFullName());
		user.setUsername(pending.getUsername());
		user.setEmail(pending.getEmail());
		user.setPasswordHash(pending.getPasswordHash());
		// Public OTP registration strictly assigns STUDENT role.
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(0);
		user.setActive(true);

		User savedUser;
		try {
			savedUser = userRepository.saveAndFlush(user);
		} catch (DataIntegrityViolationException ex) {
			pending.setInvalidatedAt(now);
			pendingRepository.save(pending);
			throw new DuplicateResourceException("An account with this email or username already exists.");
		}

		pending.setVerifiedAt(now);
		pendingRepository.save(pending);
		pendingRepository.invalidateActiveByEmail(normalizedEmail, now);

		return authService.buildAuthResponse(savedUser);
	}

	private String generateSixDigitOtp() {
		return String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
	}

	public String hashOtp(String normalizedEmail, String otp) {
		try {
			Mac mac = Mac.getInstance(HMAC_ALGORITHM);
			mac.init(new SecretKeySpec(hmacKeyBytes, HMAC_ALGORITHM));
			String input = HMAC_DOMAIN + normalizedEmail + ":" + otp;
			byte[] raw = mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(raw);
		} catch (NoSuchAlgorithmException | InvalidKeyException ex) {
			throw new IllegalStateException("HMAC-SHA256 unavailable for registration OTP hashing.", ex);
		}
	}

	private record PendingDispatch(Long pendingId, String fullName, String email, String otp) {
	}

	public record RegistrationOtpResult(
			String message,
			String email,
			int expiresInSeconds,
			int resendCooldownSeconds
	) {
	}
}
