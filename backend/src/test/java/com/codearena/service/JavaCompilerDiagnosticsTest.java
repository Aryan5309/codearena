package com.codearena.service;

import com.codearena.dto.JavaDiagnosticsDtos;
import com.codearena.dto.JavaDiagnosticsDtos.JavaDiagnosticResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JavaCompilerDiagnosticsTest {

	@Test
	void validJavaCodeProducesZeroErrors() {
		JavaCompilerDiagnosticsService service = new JavaCompilerDiagnosticsService();
		try {
			JavaDiagnosticResponse res = service.analyze("""
					import java.util.*;
					public class Main {
					    public static void main(String[] args) {
					        List<Integer> nums = List.of(1, 2, 3);
					        System.out.println(nums.size());
					    }
					}
					""", "Main.java", "Main");
			assertThat(res.available()).isTrue();
			assertThat(res.engine()).isEqualTo("JAVAC_IN_PROCESS");
			assertThat(res.diagnostics().stream().filter(d -> "error".equals(d.severity()))).isEmpty();
		} finally {
			service.shutdown();
		}
	}

	@Test
	void detectsSyntaxAndSemanticCompilationErrorsWithAccurateLocations() {
		JavaCompilerDiagnosticsService service = new JavaCompilerDiagnosticsService();
		try {
			JavaDiagnosticResponse syntaxRes = service.analyze("""
					public class Main {
					    public static void main(String[] args) {
					        int x = 5
					        System.out.println(x);
					    }
					}
					""", "Main.java", null);
			assertThat(syntaxRes.available()).isTrue();
			assertThat(syntaxRes.diagnostics())
					.anyMatch(d -> "error".equals(d.severity()) && d.line() == 3 && d.message().contains(";"));

			JavaDiagnosticResponse semanticRes = service.analyze("""
					public class Main {
					    public static void main(String[] args) {
					        int count = "not-a-number";
					        System.out.println(unknownVar);
					    }
					}
					""", "Main.java", null);
			assertThat(semanticRes.available()).isTrue();
			assertThat(semanticRes.diagnostics())
					.anyMatch(d -> "compilation".equals(d.errorType()) && d.line() == 3 && d.message().toLowerCase().contains("incompatible"))
					.anyMatch(d -> "compilation".equals(d.errorType()) && d.line() == 4 && d.message().toLowerCase().contains("cannot find symbol"));
		} finally {
			service.shutdown();
		}
	}

	@Test
	void supportsNonMainPublicClassAndCompilerWarnings() {
		JavaCompilerDiagnosticsService service = new JavaCompilerDiagnosticsService();
		try {
			JavaDiagnosticResponse customClass = service.analyze("""
					import java.util.ArrayList;
					public class BankAccount {
					    public int check() {
					        ArrayList raw = new ArrayList();
					        return raw.size();
					    }
					}
					""", "BankAccount.java", "BankAccount");
			assertThat(customClass.available()).isTrue();
			assertThat(customClass.fileName()).isEqualTo("BankAccount.java");
			assertThat(customClass.diagnostics().stream().filter(d -> "error".equals(d.severity()))).isEmpty();
			assertThat(customClass.diagnostics().stream().filter(d -> "warning".equals(d.severity()))).isNotEmpty();
		} finally {
			service.shutdown();
		}
	}

	@Test
	void neverExecutesUntrustedJavaCodeAndSanitizesFileNames() throws Exception {
		JavaCompilerDiagnosticsService service = new JavaCompilerDiagnosticsService();
		Path marker = Files.createTempFile("codearena-diag-check-", ".tmp");
		Files.deleteIfExists(marker);
		try {
			String escapedPath = marker.toAbsolutePath().toString().replace("\\", "\\\\");
			JavaDiagnosticResponse res = service.analyze("""
					import java.nio.file.*;
					public class Main {
					    static {
					        try { Files.writeString(Path.of("%s"), "PWNED"); } catch (Exception ignored) {}
					    }
					    public static void main(String[] args) {
					        System.exit(42);
					    }
					}
					""".formatted(escapedPath), "../../Evil.java", null);
			assertThat(res.available()).isTrue();
			assertThat(res.fileName()).isEqualTo("Main.java");
			assertThat(Files.exists(marker)).isFalse();
		} finally {
			Files.deleteIfExists(marker);
			service.shutdown();
		}
	}

	@Test
	void degradesGracefullyWhenSystemJavaCompilerIsUnavailable() {
		JavaCompilerDiagnosticsService jreOnly = new JavaCompilerDiagnosticsService(null);
		try {
			assertThat(jreOnly.getCapabilities().javaCompilerAvailable()).isFalse();
			assertThat(jreOnly.getCapabilities().javaCompilerEngine()).isEqualTo("JAVAC_UNAVAILABLE");
			JavaDiagnosticResponse res = jreOnly.analyze("class Main {}", "Main.java", null);
			assertThat(res.available()).isFalse();
			assertThat(res.engine()).isEqualTo("JAVAC_UNAVAILABLE");
			assertThat(res.diagnostics()).isEmpty();
		} finally {
			jreOnly.shutdown();
		}
	}

	@Test
	void rejectsOversizedSourceCode() {
		JavaCompilerDiagnosticsService service = new JavaCompilerDiagnosticsService();
		try {
			String huge = "a".repeat(JavaDiagnosticsDtos.MAX_SOURCE_CHARS + 1);
			assertThatThrownBy(() -> service.analyze(huge, "Main.java", null))
					.isInstanceOf(IllegalArgumentException.class);
		} finally {
			service.shutdown();
		}
	}
}
