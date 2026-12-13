package com.codearena.service;

import com.codearena.dto.AuthResponse;
import com.codearena.dto.LoginRequest;
import com.codearena.dto.RegisterRequest;
import com.codearena.dto.UserProfileResponse;
import com.codearena.entity.User;
import com.codearena.entity.UserRole;
import com.codearena.exception.DuplicateResourceException;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

	@Mock
	private UserRepository userRepository;

	private PasswordEncoder passwordEncoder;
	private JwtService jwtService;
	private AuthService authService;

	@BeforeEach
	void setUp() {
		passwordEncoder = new BCryptPasswordEncoder();
		jwtService = new JwtService("codearena-unit-test-secret-key-at-least-32-bytes", 86_400_000L);
		authService = new AuthService(userRepository, passwordEncoder, jwtService);
	}

	@Test
	void registerHashesPasswordWithBCryptAssignsStudentRoleAndReturnsJwt() {
		RegisterRequest request = new RegisterRequest(
				"Rohan Sharma",
				"rohan_cs25",
				"Rohan@College.edu",
				"StrongPass123!"
		);

		when(userRepository.existsByEmailIgnoreCase("rohan@college.edu")).thenReturn(false);
		when(userRepository.existsByUsernameIgnoreCase("rohan_cs25")).thenReturn(false);
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
			User saved = invocation.getArgument(0);
			ReflectionTestUtils.setField(saved, "id", 1L);
			return saved;
		});

		AuthResponse response = authService.register(request);

		ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
		verify(userRepository).save(userCaptor.capture());
		User persisted = userCaptor.getValue();

		assertThat(persisted.getEmail()).isEqualTo("rohan@college.edu");
		assertThat(persisted.getRole()).isEqualTo(UserRole.STUDENT);
		assertThat(persisted.getPasswordHash()).isNotEqualTo("StrongPass123!");
		assertThat(passwordEncoder.matches("StrongPass123!", persisted.getPasswordHash())).isTrue();

		assertThat(response.tokenType()).isEqualTo("Bearer");
		assertThat(response.accessToken()).isNotBlank();
		assertThat(response.user().role()).isEqualTo(UserRole.STUDENT);
		assertThat(response.user().email()).isEqualTo("rohan@college.edu");
	}

	@Test
	void registerThrowsConflictWhenEmailOrUsernameAlreadyExists() {
		RegisterRequest request = new RegisterRequest("Rohan", "rohan_cs25", "rohan@college.edu", "StrongPass123!");

		when(userRepository.existsByEmailIgnoreCase("rohan@college.edu")).thenReturn(true);

		assertThatThrownBy(() -> authService.register(request))
				.isInstanceOf(DuplicateResourceException.class)
				.hasMessageContaining("email");
	}

	@Test
	void loginVerifiesPasswordAndReturnsJwt() {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", 5L);
		user.setFullName("Rohan Sharma");
		user.setUsername("rohan_cs25");
		user.setEmail("rohan@college.edu");
		user.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(120);
		user.setActive(true);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));

		AuthResponse response = authService.login(new LoginRequest("rohan@college.edu", "StrongPass123!"));

		assertThat(response.tokenType()).isEqualTo("Bearer");
		assertThat(response.accessToken()).isNotBlank();
		assertThat(response.user().totalXp()).isEqualTo(120);
	}

	@Test
	void loginRejectsWrongPassword() {
		User user = new User();
		user.setEmail("rohan@college.edu");
		user.setPasswordHash(passwordEncoder.encode("StrongPass123!"));
		user.setActive(true);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));

		assertThatThrownBy(() -> authService.login(new LoginRequest("rohan@college.edu", "WrongPassword")))
				.isInstanceOf(InvalidCredentialsException.class);
	}

	@Test
	void getProfileByEmailReturnsProfileWithoutSensitiveFields() {
		User user = new User();
		ReflectionTestUtils.setField(user, "id", 5L);
		user.setFullName("Rohan Sharma");
		user.setUsername("rohan_cs25");
		user.setEmail("rohan@college.edu");
		user.setPasswordHash("secret-hash");
		user.setRole(UserRole.STUDENT);
		user.setTotalXp(340);
		user.setActive(true);

		when(userRepository.findByEmailIgnoreCase("rohan@college.edu")).thenReturn(Optional.of(user));

		UserProfileResponse profile = authService.getProfileByEmail("rohan@college.edu");

		assertThat(profile.username()).isEqualTo("rohan_cs25");
		assertThat(profile.totalXp()).isEqualTo(340);
	}
}
