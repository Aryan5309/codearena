package com.codearena.security;

import com.codearena.config.RateLimitProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.math.BigInteger;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Resolves rate-limiting client IP addresses safely without DNS lookups or blind trust of
 * client-controlled forwarding headers.
 *
 * <p>Forwarding headers are ignored unless BOTH:
 * <ol>
 *   <li>{@code app.rate-limit.trust-forwarded-headers=true}, AND</li>
 *   <li>{@code request.getRemoteAddr()} matches an explicitly configured IP/CIDR in
 *       {@code app.rate-limit.trusted-proxies}.</li>
 * </ol>
 *
 * <p>For overwrite headers ({@code X-Envoy-External-Address}, {@code X-Real-IP}), only a single
 * strict numeric IPv4/IPv6 literal is accepted. For append headers ({@code X-Forwarded-For}),
 * entries are evaluated right-to-left, skipping configured trusted proxies and stopping at the
 * first untrusted valid numeric IP; any malformed hop encountered rejects the chain and falls
 * back to {@code request.getRemoteAddr()}.
 */
public final class ClientIpResolver {

	private static final int MAX_IP_LENGTH = 45;
	private static final Pattern IPV4_PATTERN = Pattern.compile(
			"^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$"
	);
	private static final Pattern IPV6_ALLOWED_CHARS = Pattern.compile("^[0-9a-fA-F:]+$");

	private ClientIpResolver() {
	}

	public static String resolveClientIp(HttpServletRequest request, RateLimitProperties properties) {
		if (request == null) {
			return "unknown";
		}

		String remoteAddr = normalizeNumericIp(request.getRemoteAddr());
		if (remoteAddr == null) {
			return "unknown";
		}

		if (properties == null || !properties.isTrustForwardedHeaders()) {
			return remoteAddr;
		}

		List<CidrRange> trustedRanges = parseTrustedRanges(properties.getTrustedProxies());
		if (trustedRanges.isEmpty() || !matchesAny(remoteAddr, trustedRanges)) {
			return remoteAddr;
		}

		String headerName = properties.getForwardedHeaderName();
		if (headerName == null || headerName.isBlank()) {
			return remoteAddr;
		}

		String normalizedHeader = headerName.trim().toLowerCase(Locale.ROOT);
		if ("x-forwarded-for".equals(normalizedHeader)) {
			return resolveFromForwardedFor(request, headerName, trustedRanges, remoteAddr);
		}
		if ("x-envoy-external-address".equals(normalizedHeader) || "x-real-ip".equals(normalizedHeader)) {
			return resolveFromSingleIpHeader(request, headerName, remoteAddr);
		}

		return remoteAddr;
	}

	private static String resolveFromSingleIpHeader(
			HttpServletRequest request,
			String headerName,
			String fallbackRemoteAddr
	) {
		List<String> values = readAllHeaderValues(request, headerName);
		if (values.size() != 1) {
			return fallbackRemoteAddr;
		}
		String raw = values.get(0);
		if (raw == null || raw.contains(",")) {
			return fallbackRemoteAddr;
		}
		String normalized = normalizeNumericIp(raw);
		return normalized != null ? normalized : fallbackRemoteAddr;
	}

	private static String resolveFromForwardedFor(
			HttpServletRequest request,
			String headerName,
			List<CidrRange> trustedRanges,
			String fallbackRemoteAddr
	) {
		List<String> headerValues = readAllHeaderValues(request, headerName);
		if (headerValues.isEmpty()) {
			return fallbackRemoteAddr;
		}

		List<String> hops = new ArrayList<>();
		for (String value : headerValues) {
			if (value == null) {
				continue;
			}
			String[] parts = value.split(",", -1);
			for (String part : parts) {
				hops.add(part.trim());
			}
		}

		if (hops.isEmpty()) {
			return fallbackRemoteAddr;
		}

		for (int i = hops.size() - 1; i >= 0; i--) {
			String normalizedHop = normalizeNumericIp(hops.get(i));
			if (normalizedHop == null) {
				// Reject malformed forwarding chain safely instead of letting attackers steer identity.
				return fallbackRemoteAddr;
			}
			if (!matchesAny(normalizedHop, trustedRanges)) {
				return normalizedHop;
			}
		}

		return fallbackRemoteAddr;
	}

	private static List<String> readAllHeaderValues(HttpServletRequest request, String headerName) {
		Enumeration<String> headers = request.getHeaders(headerName);
		if (headers == null) {
			return List.of();
		}
		List<String> values = Collections.list(headers);
		List<String> nonNull = new ArrayList<>(values.size());
		for (String value : values) {
			if (value != null && !value.isBlank()) {
				nonNull.add(value.trim());
			}
		}
		return nonNull;
	}

	public static boolean isValidIpOrCidr(String rawEntry) {
		return parseCidrRange(rawEntry) != null;
	}

	/**
	 * Strictly validates and normalizes a numeric IPv4 or IPv6 literal without performing DNS lookup.
	 * Rejects hostnames, ports, zone IDs, CIDR masks, and malformed strings.
	 */
	public static String normalizeNumericIp(String candidate) {
		byte[] bytes = parseNumericIpBytes(candidate);
		if (bytes == null) {
			return null;
		}
		try {
			return InetAddress.getByAddress(bytes).getHostAddress();
		} catch (UnknownHostException ex) {
			return null;
		}
	}

	private static List<CidrRange> parseTrustedRanges(List<String> entries) {
		if (entries == null || entries.isEmpty()) {
			return List.of();
		}
		List<CidrRange> ranges = new ArrayList<>();
		for (String entry : entries) {
			if (entry == null || entry.isBlank()) {
				continue;
			}
			CidrRange parsed = parseCidrRange(entry);
			if (parsed != null) {
				ranges.add(parsed);
			}
		}
		return ranges;
	}

	private static CidrRange parseCidrRange(String rawEntry) {
		if (rawEntry == null || rawEntry.isBlank()) {
			return null;
		}
		String trimmed = rawEntry.trim();
		String ipPart = trimmed;
		Integer prefixLength = null;

		int slashIdx = trimmed.indexOf('/');
		if (slashIdx >= 0) {
			if (trimmed.indexOf('/', slashIdx + 1) >= 0) {
				return null;
			}
			ipPart = trimmed.substring(0, slashIdx).trim();
			String maskPart = trimmed.substring(slashIdx + 1).trim();
			if (maskPart.isEmpty() || !maskPart.chars().allMatch(Character::isDigit)) {
				return null;
			}
			try {
				prefixLength = Integer.parseInt(maskPart);
			} catch (NumberFormatException ex) {
				return null;
			}
		}

		byte[] bytes = parseNumericIpBytes(ipPart);
		if (bytes == null) {
			return null;
		}

		int bitLength = bytes.length * 8;
		int effectivePrefix = prefixLength != null ? prefixLength : bitLength;
		if (effectivePrefix < 0 || effectivePrefix > bitLength) {
			return null;
		}

		BigInteger network = toUnsignedBigInteger(bytes);
		BigInteger mask = buildMask(bitLength, effectivePrefix);
		return new CidrRange(bitLength, network.and(mask), mask);
	}

	private static boolean matchesAny(String ipLiteral, List<CidrRange> ranges) {
		byte[] bytes = parseNumericIpBytes(ipLiteral);
		if (bytes == null) {
			return false;
		}
		int bitLength = bytes.length * 8;
		BigInteger candidate = toUnsignedBigInteger(bytes);
		for (CidrRange range : ranges) {
			if (range.bitLength() == bitLength && candidate.and(range.mask()).equals(range.network())) {
				return true;
			}
		}
		return false;
	}

	private static byte[] parseNumericIpBytes(String candidate) {
		if (candidate == null) {
			return null;
		}
		String trimmed = candidate.trim();
		if (trimmed.isEmpty() || trimmed.length() > MAX_IP_LENGTH) {
			return null;
		}
		if (trimmed.indexOf(':') < 0) {
			if (!IPV4_PATTERN.matcher(trimmed).matches()) {
				return null;
			}
			String[] octets = trimmed.split("\\.");
			byte[] bytes = new byte[4];
			for (int i = 0; i < 4; i++) {
				bytes[i] = (byte) Integer.parseInt(octets[i]);
			}
			return bytes;
		}

		if (!IPV6_ALLOWED_CHARS.matcher(trimmed).matches()) {
			return null;
		}
		return parseStrictIpv6Bytes(trimmed);
	}

	private static byte[] parseStrictIpv6Bytes(String ip) {
		int doubleColonIdx = ip.indexOf("::");
		if (doubleColonIdx >= 0 && ip.indexOf("::", doubleColonIdx + 2) >= 0) {
			return null;
		}

		String[] leftGroups;
		String[] rightGroups;
		if (doubleColonIdx >= 0) {
			String left = ip.substring(0, doubleColonIdx);
			String right = ip.substring(doubleColonIdx + 2);
			leftGroups = left.isEmpty() ? new String[0] : left.split(":", -1);
			rightGroups = right.isEmpty() ? new String[0] : right.split(":", -1);
			if (leftGroups.length + rightGroups.length >= 8) {
				return null;
			}
		} else {
			leftGroups = ip.split(":", -1);
			rightGroups = new String[0];
			if (leftGroups.length != 8) {
				return null;
			}
		}

		int zeroGroups = 8 - leftGroups.length - rightGroups.length;
		byte[] result = new byte[16];
		int pos = 0;

		for (String group : leftGroups) {
			if (!writeIpv6Group(group, result, pos)) {
				return null;
			}
			pos += 2;
		}
		pos += zeroGroups * 2;
		for (String group : rightGroups) {
			if (!writeIpv6Group(group, result, pos)) {
				return null;
			}
			pos += 2;
		}
		return result;
	}

	private static boolean writeIpv6Group(String group, byte[] target, int offset) {
		if (group.isEmpty() || group.length() > 4) {
			return false;
		}
		try {
			int value = Integer.parseInt(group, 16);
			if (value < 0 || value > 0xFFFF) {
				return false;
			}
			target[offset] = (byte) ((value >>> 8) & 0xFF);
			target[offset + 1] = (byte) (value & 0xFF);
			return true;
		} catch (NumberFormatException ex) {
			return false;
		}
	}

	private static BigInteger toUnsignedBigInteger(byte[] bytes) {
		return new BigInteger(1, bytes);
	}

	private static BigInteger buildMask(int bitLength, int prefixLength) {
		if (prefixLength == 0) {
			return BigInteger.ZERO;
		}
		BigInteger allOnes = BigInteger.ONE.shiftLeft(bitLength).subtract(BigInteger.ONE);
		int hostBits = bitLength - prefixLength;
		return allOnes.shiftRight(hostBits).shiftLeft(hostBits);
	}

	private record CidrRange(int bitLength, BigInteger network, BigInteger mask) {
	}
}
