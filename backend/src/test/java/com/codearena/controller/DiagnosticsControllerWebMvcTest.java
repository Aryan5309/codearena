package com.codearena.controller;

import com.codearena.config.CorsConfig;
import com.codearena.config.RateLimitProperties;
import com.codearena.dto.JavaDiagnosticsDtos;
import com.codearena.exception.GlobalExceptionHandler;
import com.codearena.repository.UserRepository;
import com.codearena.security.JwtService;
import com.codearena.security.RateLimitingService;
import com.codearena.security.RestAccessDeniedHandler;
import com.codearena.security.RestAuthenticationEntryPoint;
import com.codearena.security.SecurityConfig;
import com.codearena.service.JavaCompilerDiagnosticsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DiagnosticsController.class)
@Import({
		SecurityConfig.class,
		CorsConfig.class,
		JwtService.class,
		RateLimitProperties.class,
		RateLimitingService.class,
		RestAuthenticationEntryPoint.class,
		RestAccessDeniedHandler.class,
		GlobalExceptionHandler.class,
		JavaCompilerDiagnosticsService.class
})
@TestPropertySource(properties = {
		"app.jwt.secret=codearena-unit-test-secret-key-at-least-32-bytes",
		"app.jwt.expiration-ms=86400000",
		"app.cors.allowed-origins=http://localhost:5173"
})
class DiagnosticsControllerWebMvcTest {

	@Autowired private MockMvc mockMvc;
	@MockitoBean private UserRepository userRepository;

	@Test
	void capabilitiesAndAnalyzeEndpointsArePublicAndValidated() throws Exception {
		mockMvc.perform(get("/api/diagnostics/capabilities"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.javaCompilerAvailable").value(true))
				.andExpect(jsonPath("$.javaCompilerEngine").value("JAVAC_IN_PROCESS"));

		mockMvc.perform(post("/api/diagnostics/java")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"sourceCode":"public class Main { public static void main(String[] a){ int x = \\"bad\\"; } }","fileName":"Main.java"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.available").value(true))
				.andExpect(jsonPath("$.diagnostics[0].severity").value("error"))
				.andExpect(jsonPath("$.diagnostics[0].errorType").value("compilation"));

		String oversized = "{\"sourceCode\":\"" + "x".repeat(JavaDiagnosticsDtos.MAX_SOURCE_CHARS + 10) + "\"}";
		mockMvc.perform(post("/api/diagnostics/java")
						.contentType(MediaType.APPLICATION_JSON)
						.content(oversized))
				.andExpect(status().isBadRequest());
	}
}
