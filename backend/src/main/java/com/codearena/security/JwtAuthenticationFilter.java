package com.codearena.security;

import com.codearena.entity.User;
import com.codearena.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Extracts and validates Bearer JWT tokens on incoming HTTP requests and verifies
 * that the referenced account remains active.
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

	private static final String BEARER_PREFIX = "Bearer ";

	private final JwtService jwtService;
	private final UserRepository userRepository;

	public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
		this.jwtService = jwtService;
		this.userRepository = userRepository;
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain filterChain
	) throws ServletException, IOException {
		String header = request.getHeader(HttpHeaders.AUTHORIZATION);
		if (header == null || !header.startsWith(BEARER_PREFIX)) {
			filterChain.doFilter(request, response);
			return;
		}

		String token = header.substring(BEARER_PREFIX.length()).trim();
		if (token.isEmpty()) {
			SecurityContextHolder.clearContext();
			filterChain.doFilter(request, response);
			return;
		}

		try {
			Claims claims = jwtService.parseAndValidateToken(token);
			String email = claims.getSubject();

			if (email != null && !email.isBlank()
					&& SecurityContextHolder.getContext().getAuthentication() == null) {
				Optional<User> activeUser = userRepository.findByEmailIgnoreCase(email.trim())
						.filter(user -> Boolean.TRUE.equals(user.getActive()));

				if (activeUser.isPresent()) {
					User user = activeUser.get();
					Object uidClaim = claims.get("uid");
					if (uidClaim instanceof Number number && !user.getId().equals(number.longValue())) {
						SecurityContextHolder.clearContext();
						filterChain.doFilter(request, response);
						return;
					}
					List<SimpleGrantedAuthority> authorities = user.getRole() != null
							? List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
							: List.of();

					UsernamePasswordAuthenticationToken authentication =
							new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities);
					authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
					SecurityContextHolder.getContext().setAuthentication(authentication);
				} else {
					SecurityContextHolder.clearContext();
				}
			}
		} catch (JwtException | IllegalArgumentException ex) {
			SecurityContextHolder.clearContext();
		}

		filterChain.doFilter(request, response);
	}
}
