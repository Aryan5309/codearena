package com.codearena.service;

import com.codearena.dto.JavaDiagnosticsDtos;
import com.codearena.dto.JavaDiagnosticsDtos.DiagnosticsCapabilitiesResponse;
import com.codearena.dto.JavaDiagnosticsDtos.JavaDiagnosticItem;
import com.codearena.dto.JavaDiagnosticsDtos.JavaDiagnosticResponse;
import com.sun.source.util.JavacTask;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileManager;
import javax.tools.JavaFileObject;
import javax.tools.JavaFileObject.Kind;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.StandardLocation;
import javax.tools.ToolProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * In-process, strictly non-executing Java compiler diagnostics backed by {@link ToolProvider#getSystemJavaCompiler()}.
 *
 * <p><strong>Security invariants:</strong>
 * <ul>
 *   <li>NEVER spawns external processes ({@code ProcessBuilder} / {@code Runtime.exec} are forbidden).</li>
 *   <li>Calls {@link JavacTask#parse()} and {@link JavacTask#analyze()} ONLY — {@code generate()} is never called,
 *       no bytecode is emitted, and no user class is ever loaded or executed.</li>
 *   <li>Passes {@code -proc:none} to completely disable annotation processors.</li>
 *   <li>Restricts the {@link JavaFileManager} strictly to JDK platform modules/classes and the single
 *       in-memory source buffer — zero host filesystem, classpath, or sourcepath access.</li>
 *   <li>Enforces bounded source size (64 KB), concurrency cap ({@code Semaphore(2)}), and hard timeout (2.5 s).</li>
 * </ul>
 *
 * <p>On JRE-only deployments (such as {@code eclipse-temurin:21-jre-alpine}), {@code compiler} is {@code null}
 * and this service degrades gracefully to {@code available = false} so the client-side {@code @lezer/java}
 * syntax parser continues seamlessly.
 */
@Service
public class JavaCompilerDiagnosticsService {

	private static final Logger log = LoggerFactory.getLogger(JavaCompilerDiagnosticsService.class);
	private static final Pattern SAFE_JAVA_FILENAME = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}\\.java$");
	private static final Pattern SAFE_CLASS_NAME = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");
	private static final int MAX_DIAGNOSTICS = 50;
	private static final int MAX_CONCURRENT_ANALYSES = 2;
	private static final long ANALYSIS_TIMEOUT_MS = 2_500L;

	private final JavaCompiler compiler;
	private final String compilerVersion;
	private final Semaphore concurrencyGate = new Semaphore(MAX_CONCURRENT_ANALYSES);
	private final ExecutorService executor;

	public JavaCompilerDiagnosticsService() {
		this(ToolProvider.getSystemJavaCompiler());
	}

	// Package-private constructor for unit testing JRE-unavailable degradation paths.
	JavaCompilerDiagnosticsService(JavaCompiler compiler) {
		this.compiler = compiler;
		this.compilerVersion = compiler != null ? System.getProperty("java.version", "unknown") : null;
		AtomicInteger idx = new AtomicInteger(1);
		this.executor = Executors.newFixedThreadPool(MAX_CONCURRENT_ANALYSES, r -> {
			Thread t = new Thread(r, "codearena-javac-diag-" + idx.getAndIncrement());
			t.setDaemon(true);
			return t;
		});
		if (compiler != null) {
			log.info("JavaCompilerDiagnosticsService initialized (javac in-process, JDK {}, zero execution).", compilerVersion);
		} else {
			log.info("JavaCompilerDiagnosticsService running in JRE-only fallback mode (no system JavaCompiler).");
		}
	}

	public DiagnosticsCapabilitiesResponse getCapabilities() {
		if (compiler != null) {
			return new DiagnosticsCapabilitiesResponse(
					true,
					"JAVAC_IN_PROCESS",
					compilerVersion,
					JavaDiagnosticsDtos.MAX_SOURCE_CHARS,
					"In-process JDK compiler diagnostics enabled (parse + type-check only; zero execution)."
			);
		}
		return new DiagnosticsCapabilitiesResponse(
				false,
				"JAVAC_UNAVAILABLE",
				null,
				JavaDiagnosticsDtos.MAX_SOURCE_CHARS,
				"JDK compiler is unavailable in this JRE runtime; client-side @lezer/java syntax diagnostics remain active."
		);
	}

	public JavaDiagnosticResponse analyze(String rawSourceCode, String rawFileName, String requiredClass) {
		long startNs = System.nanoTime();
		String sourceCode = rawSourceCode != null ? rawSourceCode : "";
		String fileName = sanitizeFileName(rawFileName, requiredClass);

		if (compiler == null) {
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_UNAVAILABLE",
					fileName,
					false,
					0L,
					"JDK compiler is unavailable in this runtime; falling back to client-side syntax parser.",
					List.of()
			);
		}

		if (sourceCode.length() > JavaDiagnosticsDtos.MAX_SOURCE_CHARS) {
			throw new IllegalArgumentException(
					"Source code exceeds the " + JavaDiagnosticsDtos.MAX_SOURCE_CHARS + "-character diagnostic limit."
			);
		}

		if (sourceCode.isBlank()) {
			return new JavaDiagnosticResponse(
					true,
					"JAVAC_IN_PROCESS",
					fileName,
					false,
					elapsedMs(startNs),
					null,
					List.of()
			);
		}

		if (!concurrencyGate.tryAcquire()) {
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_BUSY",
					fileName,
					false,
					elapsedMs(startNs),
					"Java compiler diagnostics are temporarily busy; client-side syntax checks remain active.",
					List.of()
			);
		}

		Future<JavaDiagnosticResponse> future = null;
		try {
			future = executor.submit(() -> runParseAndAnalyze(sourceCode, fileName, startNs));
			return future.get(ANALYSIS_TIMEOUT_MS, TimeUnit.MILLISECONDS);
		} catch (TimeoutException ex) {
			if (future != null) {
				future.cancel(true);
			}
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_TIMEOUT",
					fileName,
					false,
					elapsedMs(startNs),
					"Java compiler analysis timed out after 2.5 s; client-side syntax checks remain active.",
					List.of()
			);
		} catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_INTERRUPTED",
					fileName,
					false,
					elapsedMs(startNs),
					"Java compiler analysis was interrupted.",
					List.of()
			);
		} catch (ExecutionException ex) {
			log.warn("Java compiler diagnostic analysis failed safely: {}", ex.getCause() != null ? ex.getCause().getClass().getSimpleName() : ex.getClass().getSimpleName());
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_ERROR",
					fileName,
					false,
					elapsedMs(startNs),
					"Java compiler analysis could not complete safely; client-side syntax checks remain active.",
					List.of()
			);
		} finally {
			concurrencyGate.release();
		}
	}

	private JavaDiagnosticResponse runParseAndAnalyze(String sourceCode, String fileName, long startNs) {
		DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
		StandardJavaFileManager baseManager = compiler.getStandardFileManager(collector, Locale.ROOT, null);
		try (JavaFileManager sandboxedManager = new ReadOnlyJdkOnlyFileManager(baseManager)) {
			JavaFileObject sourceObj = new InMemoryJavaSource(fileName, sourceCode);
			// Strict flags: Java 21 release semantics when running on JDK 21+, zero annotation processing,
			// useful non-blocking warnings, zero disk emission.
			List<String> options = new ArrayList<>();
			options.add("-proc:none");
			options.add("-Xlint:empty,fallthrough,divzero,rawtypes,unchecked");
			int runtimeMajor = Runtime.version().feature();
			if (runtimeMajor >= 21) {
				options.add("--release");
				options.add("21");
			}

			JavaCompiler.CompilationTask rawTask = compiler.getTask(
					null,
					sandboxedManager,
					collector,
					options,
					null,
					List.of(sourceObj)
			);

			if (rawTask instanceof JavacTask javacTask) {
				javacTask.parse();
				javacTask.analyze();
				// Deliberately NEVER call javacTask.generate() — no bytecode emitted, nothing executed.
			} else {
				rawTask.call();
			}

			List<JavaDiagnosticItem> items = new ArrayList<>();
			boolean truncated = false;
			int[] lineStarts = computeLineStarts(sourceCode);

			for (Diagnostic<? extends JavaFileObject> d : collector.getDiagnostics()) {
				if (items.size() >= MAX_DIAGNOSTICS) {
					truncated = true;
					break;
				}
				String severity = mapSeverity(d.getKind());
				String errorType = mapErrorType(d.getKind(), d.getCode());
				int line = d.getLineNumber() > 0 ? (int) d.getLineNumber() : 1;
				int column = d.getColumnNumber() > 0 ? (int) d.getColumnNumber() : 1;

				int endLine = line;
				int endColumn = column + 1;
				if (d.getEndPosition() != Diagnostic.NOPOS && d.getEndPosition() > d.getStartPosition()) {
					int[] endPos = offsetToLineCol(lineStarts, (int) Math.min(d.getEndPosition(), sourceCode.length()));
					endLine = endPos[0];
					endColumn = Math.max(column + (endLine == line ? 1 : 0), endPos[1]);
				}

				String message = sanitizeMessage(d.getMessage(Locale.ROOT), fileName);
				items.add(new JavaDiagnosticItem(
						severity,
						errorType,
						line,
						column,
						endLine,
						endColumn,
						d.getCode(),
						message
				));
			}

			return new JavaDiagnosticResponse(
					true,
					"JAVAC_IN_PROCESS",
					fileName,
					truncated,
					elapsedMs(startNs),
					null,
					List.copyOf(items)
			);
		} catch (Exception ex) {
			log.warn("Sandboxed javac parse/analyze aborted: {}", ex.getClass().getSimpleName());
			return new JavaDiagnosticResponse(
					false,
					"JAVAC_ERROR",
					fileName,
					false,
					elapsedMs(startNs),
					"Java compiler analysis encountered an unexpected error; client-side syntax checks remain active.",
					List.of()
			);
		}
	}

	private static String sanitizeFileName(String rawFileName, String requiredClass) {
		if (rawFileName != null && !rawFileName.isBlank()) {
			String candidate = rawFileName.trim();
			if (SAFE_JAVA_FILENAME.matcher(candidate).matches()) {
				return candidate;
			}
		}
		if (requiredClass != null && !requiredClass.isBlank()) {
			String cleaned = requiredClass.trim()
					.replaceFirst("^public\\s+", "")
					.replaceFirst("^class\\s+", "")
					.trim();
			if (SAFE_CLASS_NAME.matcher(cleaned).matches()) {
				return cleaned + ".java";
			}
		}
		return "Main.java";
	}

	private static String mapSeverity(Diagnostic.Kind kind) {
		if (kind == null) return "info";
		return switch (kind) {
			case ERROR -> "error";
			case WARNING, MANDATORY_WARNING -> "warning";
			default -> "info";
		};
	}

	private static String mapErrorType(Diagnostic.Kind kind, String code) {
		if (kind == Diagnostic.Kind.WARNING || kind == Diagnostic.Kind.MANDATORY_WARNING) {
			return "warning";
		}
		if (kind == Diagnostic.Kind.NOTE || kind == Diagnostic.Kind.OTHER) {
			return "style";
		}
		if (code != null && (
				code.contains(".expected")
						|| code.contains("illegal.start")
						|| code.contains("unclosed.")
						|| code.contains("reached.end.of.file")
						|| code.contains("not.stmt")
						|| code.contains("orphaned")
						|| code.contains("premature.eof"))) {
			return "syntax";
		}
		return "compilation";
	}

	private static String sanitizeMessage(String raw, String fileName) {
		if (raw == null || raw.isBlank()) {
			return "Java compiler reported an issue.";
		}
		String cleaned = raw
				.replace("mem:///", "")
				.replace(fileName + ":", "")
				.replaceAll("[A-Za-z]:\\\\[^\\s:]+", "[restricted-path]")
				.replaceAll("/(?:usr|lib|opt|app|home|tmp|var|etc)/[^\\s:]+", "[restricted-path]")
				.replaceAll("\\r?\\n+", " — ")
				.trim();
		return cleaned.length() <= 400 ? cleaned : cleaned.substring(0, 397) + "...";
	}

	private static int[] computeLineStarts(String text) {
		List<Integer> starts = new ArrayList<>();
		starts.add(0);
		for (int i = 0; i < text.length(); i++) {
			if (text.charAt(i) == '\n') {
				starts.add(i + 1);
			}
		}
		int[] arr = new int[starts.size()];
		for (int i = 0; i < starts.size(); i++) {
			arr[i] = starts.get(i);
		}
		return arr;
	}

	private static int[] offsetToLineCol(int[] lineStarts, int offset) {
		int lo = 0;
		int hi = lineStarts.length - 1;
		while (lo <= hi) {
			int mid = (lo + hi) >>> 1;
			if (lineStarts[mid] <= offset) {
				lo = mid + 1;
			} else {
				hi = mid - 1;
			}
		}
		int lineIdx = Math.max(0, hi);
		return new int[] { lineIdx + 1, (offset - lineStarts[lineIdx]) + 1 };
	}

	private static long elapsedMs(long startNs) {
		return Math.max(0L, (System.nanoTime() - startNs) / 1_000_000L);
	}

	@PreDestroy
	public void shutdown() {
		executor.shutdownNow();
	}

	private static final class InMemoryJavaSource extends SimpleJavaFileObject {
		private final String code;

		InMemoryJavaSource(String fileName, String code) {
			super(URI.create("mem:///" + fileName), Kind.SOURCE);
			this.code = code;
		}

		@Override
		public CharSequence getCharContent(boolean ignoreEncodingErrors) {
			return code;
		}
	}

	/**
	 * Strictly confines {@code javac} to JDK platform classes/modules only.
	 * Blocks all disk reads, classpath probing, annotation processor jars, and output file writes.
	 */
	private static final class ReadOnlyJdkOnlyFileManager extends ForwardingJavaFileManager<StandardJavaFileManager> {

		ReadOnlyJdkOnlyFileManager(StandardJavaFileManager delegate) {
			super(delegate);
		}

		private boolean isAllowedJdkLocation(Location location) {
			return location == StandardLocation.SYSTEM_MODULES
					|| location == StandardLocation.PLATFORM_CLASS_PATH;
		}

		@Override
		public Iterable<JavaFileObject> list(Location location, String packageName, Set<Kind> kinds, boolean recurse)
				throws IOException {
			if (!isAllowedJdkLocation(location)) {
				return List.of();
			}
			return super.list(location, packageName, kinds, recurse);
		}

		@Override
		public Iterable<Set<Location>> listLocationsForModules(Location location) throws IOException {
			if (location == StandardLocation.SYSTEM_MODULES) {
				return super.listLocationsForModules(location);
			}
			return List.of();
		}

		@Override
		public boolean hasLocation(Location location) {
			return isAllowedJdkLocation(location) && super.hasLocation(location);
		}

		@Override
		public JavaFileObject getJavaFileForInput(Location location, String className, Kind kind) throws IOException {
			if (!isAllowedJdkLocation(location)) {
				throw new SecurityException("Filesystem and external classpath access is blocked during diagnostics.");
			}
			return super.getJavaFileForInput(location, className, kind);
		}

		@Override
		public JavaFileObject getJavaFileForOutput(Location location, String className, Kind kind, FileObject sibling) {
			throw new SecurityException("Bytecode/file emission is disabled during diagnostics.");
		}

		@Override
		public FileObject getFileForInput(Location location, String packageName, String relativeName) {
			throw new SecurityException("Arbitrary file reads are blocked during diagnostics.");
		}

		@Override
		public FileObject getFileForOutput(Location location, String packageName, String relativeName, FileObject sibling) {
			throw new SecurityException("File writes are disabled during diagnostics.");
		}

		@Override
		public ClassLoader getClassLoader(Location location) {
			return null;
		}
	}
}
