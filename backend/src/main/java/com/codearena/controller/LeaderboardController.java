package com.codearena.controller;

import com.codearena.dto.LeaderboardEntryResponse;
import com.codearena.dto.PagedResponse;
import com.codearena.service.LeaderboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes public read-only student leaderboard endpoints backed by real student XP totals.
 */
@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {

	private final LeaderboardService leaderboardService;

	public LeaderboardController(LeaderboardService leaderboardService) {
		this.leaderboardService = leaderboardService;
	}

	@GetMapping
	public ResponseEntity<PagedResponse<LeaderboardEntryResponse>> getLeaderboard(
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "10") int size
	) {
		return ResponseEntity.ok(leaderboardService.getLeaderboard(page, size));
	}
}
