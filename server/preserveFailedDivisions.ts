import type { Subdivision } from '../src/lib/espn/client';
import type { Game } from '../src/lib/game/types';
import type { StoredGame } from '../src/lib/game/storedScoreboard';

/**
 * When one division's ESPN request fails but the other succeeds, keep the failed
 * division's games from the previously saved file instead of overwriting them
 * with nothing. Two parts:
 *
 *  - `carried`: previously saved games from a failed division that this poll
 *    didn't return at all. They stay in stored form (the trimmed shape can't be
 *    turned back into a full `Game` here) and are appended to the file as-is.
 *  - `games`: a cross-division game still arrives through the successful query,
 *    but tagged with only that division, so the failed one's tag is restored to
 *    keep the FBS/FCS filter from hiding it.
 *
 * No I/O here on purpose, same rule as `preserveOdds.ts`.
 */
export function preserveFailedDivisions(
	freshGames: Game[],
	previousGames: StoredGame[] | undefined,
	failed: readonly Subdivision[]
): { games: Game[]; carried: StoredGame[] } {
	if (!failed.length || !previousGames?.length) return { games: freshGames, carried: [] };

	const previousById = new Map(previousGames.map((game) => [game.id, game]));
	const freshIds = new Set(freshGames.map((game) => game.id));

	const games = freshGames.map((game) => {
		const restored = (previousById.get(game.id)?.subdivisions ?? []).filter(
			(subdivision) => failed.includes(subdivision) && !game.subdivisions.includes(subdivision)
		);
		return restored.length ? { ...game, subdivisions: [...game.subdivisions, ...restored] } : game;
	});

	const carried = previousGames
		.filter((game) => !freshIds.has(game.id))
		.filter((game) => game.subdivisions.some((subdivision) => failed.includes(subdivision)))
		// Read back from JSON, so `kickoff` is really an ISO string at runtime.
		.map((game) => ({ ...game, kickoff: new Date(game.kickoff) }));

	return { games, carried };
}
