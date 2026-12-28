package com.codearena.service;

import com.codearena.config.Judge0Properties;
import com.codearena.config.RateLimitProperties;
import com.codearena.config.SubmissionQueueProperties;
import com.codearena.dto.CodeExecutionRequest;
import com.codearena.entity.User;
import com.codearena.exception.ExecutionUnavailableException;
import com.codearena.repository.NotificationRepository;
import com.codearena.repository.PasswordResetOtpRepository;
import com.codearena.repository.ProblemRepository;
import com.codearena.repository.RefreshTokenRepository;
import com.codearena.repository.SubjectRepository;
import com.codearena.repository.SubmissionJobRepository;
import com.codearena.repository.TestCaseRepository;
import com.codearena.repository.UserRepository;
import com.codearena.security.RateLimitingService;
import com.codearena.security.RateLimitingService.RateLimitPolicy;
import com.codearena.service.execution.CodeExecutionService;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Regression tests for security and fail-closed fixes discovered during the global launch audit.
 */
class AuditSecurityFixesTest {

	@Test
	void submissionQueuePropertiesDefaultsWorkerEnabledToFalse() {
		assertThat(new SubmissionQueueProperties().isWorkerEnabled()).isFalse();
	}

	@Test
	void enqueueSubmissionFailsClosedWhenExecutionOrWorkerDisabled() {
		SubmissionJobRepository jobRepository = mock(SubmissionJobRepository.class);
		UserRepository userRepository = mock(UserRepository.class);
		ProblemRepository problemRepository = mock(ProblemRepository.class);
		TestCaseRepository testCaseRepository = mock(TestCaseRepository.class);
		CodeExecutionService codeExecutionService = mock(CodeExecutionService.class);
		SubmissionPersistenceService persistenceService = mock(SubmissionPersistenceService.class);
		ProviderExecutionCoordinator coordinator = mock(ProviderExecutionCoordinator.class);
		PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);

		Judge0Properties judge0 = new Judge0Properties();
		judge0.setEnabled(false);
		SubmissionQueueProperties queueProps = new SubmissionQueueProperties();
		queueProps.setWorkerEnabled(true);

		SubmissionQueueService service = new SubmissionQueueService(
				jobRepository, userRepository, problemRepository, testCaseRepository,
				codeExecutionService, persistenceService, coordinator, judge0, queueProps, txManager
		);

		assertThatThrownBy(() -> service.enqueueSubmission(
				"two-sum", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu", "idem-1"
		)).isInstanceOf(ExecutionUnavailableException.class);
		verify(jobRepository, never()).saveAndFlush(any());

		judge0.setEnabled(true);
		queueProps.setWorkerEnabled(false);
		assertThatThrownBy(() -> service.enqueueSubmission(
				"two-sum", new CodeExecutionRequest("java", "class Main {}"), "student@college.edu", "idem-2"
		)).isInstanceOf(ExecutionUnavailableException.class);
		verify(jobRepository, never()).saveAndFlush(any());
	}

	@Test
	void forgotPasswordReturnsGeneric200WithoutAccountEnumerationAndRespectsHourlyCap() {
		UserRepository userRepository = mock(UserRepository.class);
		PasswordResetOtpRepository otpRepository = mock(PasswordResetOtpRepository.class);
		RefreshTokenRepository refreshTokenRepository = mock(RefreshTokenRepository.class);
		EmailDeliveryService emailService = mock(EmailDeliveryService.class);
		when(emailService.isEnabled()).thenReturn(true);

		PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
		when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());

		PasswordResetService service = new PasswordResetService(
				userRepository, otpRepository, refreshTokenRepository,
				new BCryptPasswordEncoder(), emailService,
				"0123456789abcdef0123456789abcdef", txManager
		);

		// Unknown email must return the same generic result instead of 404.
		when(userRepository.findByEmailIgnoreCase("unknown@college.edu")).thenReturn(Optional.empty());
		PasswordResetService.ForgotPasswordResult unknownResult = service.requestResetOtp("unknown@college.edu");
		assertThat(unknownResult.message()).contains("If an active account exists");
		assertThat(unknownResult.expiresInSeconds()).isEqualTo(PasswordResetService.OTP_EXPIRATION_SECONDS);
		verify(emailService, never()).sendPasswordResetOtpEmail(any(), any(), any(), eq(10));

		// Active user who already hit MAX_OTP_PER_HOUR must not trigger another email.
		User activeUser = new User();
		ReflectionTestUtils.setField(activeUser, "id", 42L);
		activeUser.setEmail("student@college.edu");
		activeUser.setFullName("Student");
		activeUser.setActive(true);
		when(userRepository.findByEmailIgnoreCase("student@college.edu")).thenReturn(Optional.of(activeUser));
		when(userRepository.findActiveByIdForUpdate(42L)).thenReturn(Optional.of(activeUser));
		when(otpRepository.findTopByUserIdOrderByIdDesc(42L)).thenReturn(Optional.empty());
		when(otpRepository.countByUserIdAndCreatedAtAfter(eq(42L), any(Instant.class)))
				.thenReturn((long) PasswordResetService.MAX_OTP_PER_HOUR);

		PasswordResetService.ForgotPasswordResult cappedResult = service.requestResetOtp("student@college.edu");
		assertThat(cappedResult.message()).isEqualTo(unknownResult.message());
		verify(emailService, never()).sendPasswordResetOtpEmail(any(), any(), any(), eq(10));
	}

	@Test
	void notificationSanitizeTargetUrlRejectsBackslashesAndControlChars() {
		NotificationService service = new NotificationService(
				mock(NotificationRepository.class),
				mock(UserRepository.class),
				mock(SubjectRepository.class),
				mock(AdminAuditService.class)
		);

		assertThat(service.sanitizeTargetUrl("/subjects/dsa")).isEqualTo("/subjects/dsa");
		assertThat(service.sanitizeTargetUrl(null)).isEqualTo("/notifications");
		assertThatThrownBy(() -> service.sanitizeTargetUrl("//evil.example"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> service.sanitizeTargetUrl("/\\evil.example"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> service.sanitizeTargetUrl("/home\r\nSet-Cookie:a=b"))
				.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> service.sanitizeTargetUrl("https://evil.example"))
				.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rateLimiterCoversRefreshLogoutAndMcqPolicies() {
		RateLimitProperties props = new RateLimitProperties();
		props.getRefresh().setCapacity(1);
		props.getRefresh().setRefillTokens(1);
		props.getMcqSubmit().setCapacity(1);
		props.getMcqSubmit().setRefillTokens(1);

		RateLimitingService service = new RateLimitingService(props);
		assertThat(service.tryConsume(RateLimitPolicy.AUTH_REFRESH, "ip:1.2.3.4").allowed()).isTrue();
		assertThat(service.tryConsume(RateLimitPolicy.AUTH_REFRESH, "ip:1.2.3.4").allowed()).isFalse();
		assertThat(service.tryConsume(RateLimitPolicy.MCQ_SUBMIT, "user:a@b.com").allowed()).isTrue();
		assertThat(service.tryConsume(RateLimitPolicy.MCQ_SUBMIT, "user:a@b.com").allowed()).isFalse();
	}
}
