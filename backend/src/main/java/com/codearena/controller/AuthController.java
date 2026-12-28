package com.codearena.controller;

import com.codearena.dto.AuthResponse;
import com.codearena.dto.ForgotPasswordRequest;
import com.codearena.dto.LoginRequest;
import com.codearena.dto.RegisterRequest;
import com.codearena.dto.ResetPasswordRequest;
import com.codearena.dto.UsernameAvailabilityResponse;
import com.codearena.dto.VerifyRegistrationOtpRequest;
import com.codearena.exception.InvalidCredentialsException;
import com.codearena.service.AuthService;
import com.codearena.service.PasswordResetService;
import com.codearena.service.PasswordResetService.ForgotPasswordResult;
import com.codearena.service.RefreshTokenService;
import com.codearena.service.RefreshTokenService.RefreshRotationResult;
import com.codearena.service.RegistrationOtpService;
import com.codearena.service.RegistrationOtpService.RegistrationOtpResult;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes public registration, login, refresh-session renewal, and logout endpoints.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final AuthService authService;
	private final RefreshTokenService refreshTokenService;
	private final PasswordResetService passwordResetService;
	private final RegistrationOtpService registrationOtpService;

	public AuthController(
			AuthService authService,
			RefreshTokenService refreshTokenService,
			PasswordResetService passwordResetService,
			RegistrationOtpService registrationOtpService
	) {
		this.authService = authService;
		this.refreshTokenService = refreshTokenService;
		this.passwordResetService = passwordResetService;
		this.registrationOtpService = registrationOtpService;
	}

	@GetMapping("/check-username")
	public ResponseEntity<UsernameAvailabilityResponse> checkUsername(
			@RequestParam(defaultValue = "") String username
	) {
		return ResponseEntity.ok(authService.checkUsernameAvailability(username));
	}

	@PostMapping("/register/request-otp")
	public ResponseEntity<Map<String, Object>> requestRegistrationOtp(
			@Valid @RequestBody RegisterRequest request
	) {
		RegistrationOtpResult result = registrationOtpService.requestRegistrationOtp(request);
		return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of(
				"message", result.message(),
				"email", result.email(),
				"expiresInSeconds", result.expiresInSeconds(),
				"resendCooldownSeconds", result.resendCooldownSeconds()
		));
	}

	@PostMapping("/register/verify-otp")
	public ResponseEntity<AuthResponse> verifyRegistrationOtp(
			@Valid @RequestBody VerifyRegistrationOtpRequest request
	) {
		AuthResponse response = registrationOtpService.verifyRegistrationOtp(request.email(), request.otp());
		ResponseCookie refreshCookie = refreshTokenService.issueRefreshCookieForEmail(
				response.user().email(), false
		);
		return ResponseEntity.status(HttpStatus.CREATED)
				.header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
				.body(response);
	}

	/**
	 * Direct unverified registration is disabled to enforce email OTP verification before creating
	 * any active student account.
	 */
	@PostMapping("/register")
	public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request) {
		return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
				"status", HttpStatus.FORBIDDEN.value(),
				"error", HttpStatus.FORBIDDEN.getReasonPhrase(),
				"code", "EMAIL_OTP_REQUIRED",
				"message", "Email verification is required before creating an account. Please use the verification code flow."
		));
	}

	@PostMapping("/login")
	public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
		AuthResponse response = authService.login(request);
		ResponseCookie refreshCookie = refreshTokenService.issueRefreshCookieForEmail(
				response.user().email(), Boolean.TRUE.equals(request.rememberMe())
		);
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
				.body(response);
	}

	@PostMapping("/refresh")
	public ResponseEntity<?> refresh(HttpServletRequest request) {
		refreshTokenService.verifyCsrfRequest(request);
		String rawRefreshToken = refreshTokenService.extractRefreshTokenFromRequest(request);
		try {
			RefreshRotationResult rotation = refreshTokenService.rotateRefreshToken(rawRefreshToken);
			AuthResponse response = authService.buildAuthResponse(rotation.user());
			return ResponseEntity.ok()
					.header(HttpHeaders.SET_COOKIE, rotation.cookie().toString())
					.body(response);
		} catch (InvalidCredentialsException ex) {
			ResponseCookie clearedCookie = refreshTokenService.buildClearedRefreshCookie();
			return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
					.header(HttpHeaders.SET_COOKIE, clearedCookie.toString())
					.body(Map.of(
							"status", HttpStatus.UNAUTHORIZED.value(),
							"error", HttpStatus.UNAUTHORIZED.getReasonPhrase(),
							"message", ex.getMessage()
					));
		}
	}

	@PostMapping("/logout")
	public ResponseEntity<Map<String, String>> logout(HttpServletRequest request) {
		refreshTokenService.verifyCsrfRequest(request);
		String rawRefreshToken = refreshTokenService.extractRefreshTokenFromRequest(request);
		refreshTokenService.revokeByRawToken(rawRefreshToken);
		ResponseCookie clearedCookie = refreshTokenService.buildClearedRefreshCookie();
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, clearedCookie.toString())
				.body(Map.of("message", "Signed out successfully."));
	}

	@PostMapping("/forgot-password")
	public ResponseEntity<Map<String, Object>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
		ForgotPasswordResult result = passwordResetService.requestResetOtp(request.email());
		return ResponseEntity.ok(Map.of(
				"message", result.message(),
				"expiresInSeconds", result.expiresInSeconds(),
				"resendCooldownSeconds", result.resendCooldownSeconds()
		));
	}

	@PostMapping("/reset-password")
	public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
		passwordResetService.resetPasswordWithOtp(request.email(), request.otp(), request.newPassword());
		ResponseCookie clearedCookie = refreshTokenService.buildClearedRefreshCookie();
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, clearedCookie.toString())
				.body(Map.of(
						"message",
						"Your password has been reset successfully. You can now sign in with your new password."
				));
	}
}
