package com.codearena.service;

import com.codearena.dto.AuthResponse;
import com.codearena.dto.LoginRequest;
import com.codearena.dto.RegisterRequest;
import com.codearena.dto.UserProfileResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.exception.ResourceNotFoundException;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles student registration, BCrypt password verification, JWT issuance, and profile retrieval.
 */
@Service
public class AuthService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	private final String dummyPasswordHash;

	public AuthService(
			UserRepository userRepository,
			PasswordEncoder passwordEncoder,
			JwtService jwtService
	) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtService = jwtService;
		// Pre-computed BCrypt hash used on missing/inactive accounts to keep login timing consistent.
		this.dummyPasswordHash = passwordEncoder.encode("codearena-dummy-timing-guard");
	}

	@Transactional
	public AuthResponse register(RegisterRequest request) {
		String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
		String normalizedUsername = request.username().trim();

		if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
			throw new DuplicateResourceException("An account with this email already exists.");
		}
		if (userRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
			throw new DuplicateResourceException("Username is already taken.");
		}

		User user = new User();
		user.setFullName(request.fullName().trim());
		user.setUsername(normalizedUsername);
		user.setEmail(normalizedEmail);
		user.setPasswordHash(passwordEncoder.encode(request.password()));
		// Public registration always assigns the STUDENT role.
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(0);
		user.setActive(true);

		User savedUser = userRepository.save(user);
		return buildAuthResponse(savedUser);
	}

	@Transactional(readOnly = true)
	public AuthResponse login(LoginRequest request) {
		String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

		User user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
		if (user == null || !Boolean.TRUE.equals(user.getActive())) {
			// Run BCrypt verification even when account is absent/inactive to mitigate timing enumeration.
			passwordEncoder.matches(request.password(), dummyPasswordHash);
			throw new InvalidCredentialsException("Invalid email or password.");
		}

		if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
			throw new InvalidCredentialsException("Invalid email or password.");
		}

		return buildAuthResponse(user);
	}

	@Transactional(readOnly = true)
	public UserProfileResponse getProfileByEmail(String email) {
		User user = userRepository.findByEmailIgnoreCase(email)
				.filter(u -> Boolean.TRUE.equals(u.getActive()))
				.orElseThrow(() -> new ResourceNotFoundException("Authenticated student profile not found."));

		return toProfileResponse(user);
	}

	public AuthResponse buildAuthResponse(User user) {
		String token = jwtService.generateToken(user);
		return new AuthResponse(
				token,
				"Bearer",
				jwtService.getExpirationMs(),
				toProfileResponse(user)
		);
	}

	private UserProfileResponse toProfileResponse(User user) {
		return new UserProfileResponse(
				user.getId(),
				user.getFullName(),
				user.getUsername(),
				user.getEmail(),
				user.getRole(),
				user.getTotalXp(),
				user.getCreatedAt()
		);
	}
}
