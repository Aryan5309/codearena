package com.codearena.service;

import java.util.List;

/**
 * In-memory catalog of fictional student profiles shown ONLY on the development leaderboard
 * when {@code app.leaderboard.demo-enabled=true}. Never persisted to the database and never
 * usable for authentication.
 */
public final class DemoLeaderboardCatalog {

	public record DemoStudentProfile(
			String fullName,
			String username,
			String contactEmail,
			String specialization,
			int totalXp,
			long solvedCount,
			long submissionCount,
			double acceptanceRate,
			String avatarUrl
	) {
	}

	private static final List<DemoStudentProfile> PROFILES = List.of(
			new DemoStudentProfile(
					"Aarav Sharma",
					"aarav_codes",
					"aarav.sharma@example.com",
					"DSA & C++",
					460,
					26L,
					30L,
					86.7,
					"/avatars/aarav-sharma.png"
			),
			new DemoStudentProfile(
					"Priya Verma",
					"priya_dev",
					"priya.verma@example.com",
					"Java & Backend",
					410,
					23L,
					28L,
					82.1,
					"/avatars/priya-verma.png"
			),
			new DemoStudentProfile(
					"Rohan Kumar",
					"rohan_builds",
					"rohan.kumar@example.com",
					"Web Development",
					350,
					20L,
					26L,
					76.9,
					"/avatars/rohan-kumar.png"
			),
			new DemoStudentProfile(
					"Ananya Singh",
					"ananya_codes",
					"ananya.singh@example.com",
					"Python & AI/ML",
					290,
					17L,
					23L,
					73.9,
					"/avatars/ananya-singh.png"
			),
			new DemoStudentProfile(
					"Aditya Raj",
					"aditya_tech",
					"aditya.raj@example.com",
					"Competitive Programming",
					230,
					14L,
					20L,
					70.0,
					"/avatars/aditya-raj.png"
			)
	);

	private DemoLeaderboardCatalog() {
	}

	public static List<DemoStudentProfile> getProfiles() {
		return PROFILES;
	}
}
