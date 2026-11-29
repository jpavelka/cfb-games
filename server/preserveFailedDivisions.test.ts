import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preserveFailedDivisions } from './preserveFailedDivisions.ts';
import type { Game, GameStatus, GameTeam } from '../src/lib/game/types';
import type { StoredGame } from '../src/lib/game/storedScoreboard';

function makeTeam(overrides: Partial<GameTeam> = {}): GameTeam {
	return {
		id: '1',
		homeAway: 'home',
		location: 'Team',
		displayName: 'Team',
		abbreviation: 'TM',
		...overrides
	};
}

function makeStatus(overrides: Partial<GameStatus> = {}): GameStatus {
	return {
		state: 'in',
		completed: false,
		description: '',
		detail: '',
		shortDetail: '',
		canceled: false,
		postponed: false,
		delayed: false,
		...overrides
	};
}

function makeGame(id: string, subdivisions: Game['subdivisions']): Game {
	const away = makeTeam({ id: 'away', homeAway: 'away' });
	const home = makeTeam({ id: 'home', homeAway: 'home' });
	return {
		id,
		name: 'Away at Home',
		shortName: 'AWY @ HM',
		kickoff: new Date('2026-08-29T19:00:00Z'),
		kickoffTbd: false,
		status: makeStatus(),
		away,
		home,
		teams: [away, home],
		broadcasts: [],
		neutralSite: false,
		conferenceGame: false,
		seasonType: 2,
		subdivisions,
		espnUrl: 'https://example.com'
	};
}

/** A game as it comes back from the saved JSON file: `kickoff` is a string. */
function makeStored(id: string, subdivisions: Game['subdivisions']): StoredGame {
	return JSON.parse(JSON.stringify(makeGame(id, subdivisions)));
}

test('carries over the failed division\'s games, with kickoff revived', () => {
	const { games, carried } = preserveFailedDivisions(
		[makeGame('fcs-only', ['fcs'])],
		[makeStored('fbs-only', ['fbs']), makeStored('fcs-only', ['fcs'])],
		['fbs']
	);

	assert.deepEqual(games.map((game) => game.id), ['fcs-only']);
	assert.deepEqual(carried.map((game) => game.id), ['fbs-only']);
	assert.ok(carried[0].kickoff instanceof Date);
});

test('keeps fresh data for a cross-division game and restores the failed tag', () => {
	const { games, carried } = preserveFailedDivisions(
		[makeGame('cross', ['fcs'])],
		[makeStored('cross', ['fbs', 'fcs'])],
		['fbs']
	);

	assert.deepEqual(games[0].subdivisions, ['fcs', 'fbs']);
	assert.deepEqual(carried, []);
});

test('drops a vanished game from a division that succeeded', () => {
	const { carried } = preserveFailedDivisions([], [makeStored('gone', ['fcs'])], ['fbs']);

	assert.deepEqual(carried, []);
});

test('carries nothing when no division failed', () => {
	const { carried } = preserveFailedDivisions([], [makeStored('gone', ['fbs'])], []);

	assert.deepEqual(carried, []);
});
