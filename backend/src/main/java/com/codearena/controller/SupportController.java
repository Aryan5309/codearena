package com.codearena.controller;

import com.codearena.dto.SupportContactRequest;
import com.codearena.entity.User;
import com.codearena.repository.UserRepository;
import com.codearena.service.EmailDeliveryService;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public Contact Support endpoint accessible to visitors, students, admins, and deactivated users.
 * Validates inputs, blocks email-header injection, applies honeypot filtering, and delivers mail
 * via {@link EmailDeliveryService} strictly to the configured support destination.
 */
@RestController
@RequestMapping("/api/support")
public class SupportController {

	private static final String SUCCESS_MESSAGE =
			"Thank you for contacting CodeArena Support. Our team has received your message.";

	private final EmailDeliveryService emailDeliveryService;
	private final UserRepository userRepository;

	public SupportController(EmailDeliveryService emailDeliveryService, UserRepository userRepository) {
		this.emailDeliveryService = emailDeliveryService;
		this.userRepository = userRepository;
	}

	@PostMapping("/contact")
	public ResponseEntity<Map<String, String>> submitSupportRequest(
			@Valid @RequestBody SupportContactRequest request,
			Authentication authentication
	) {
		// Lightweight honeypot: silently acknowledge automated bots without sending email.
		if (request.website() != null && !request.website().isBlank()) {
			return ResponseEntity.ok(Map.of(
					"title", "Message Sent Successfully!",
					"message", SUCCESS_MESSAGE
			));
		}

		String verifiedReplyTo = null;
		if (authentication != null && authentication.isAuthenticated() && authentication.getName() != null) {
			verifiedReplyTo = userRepository.findByEmailIgnoreCase(authentication.getName().trim())
					.filter(u -> Boolean.TRUE.equals(u.getActive()))
					.map(User::getEmail)
					.orElse(null);
		}

		emailDeliveryService.sendSupportEmail(
				request.name(),
				request.subject(),
				request.message(),
				verifiedReplyTo,
				Instant.now()
		);

		return ResponseEntity.ok(Map.of(
				"title", "Message Sent Successfully!",
				"message", SUCCESS_MESSAGE
		));
	}
}
