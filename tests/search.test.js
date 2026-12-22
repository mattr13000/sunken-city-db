// Covers name normalization and search ranking.
import { expect, test } from 'vitest';
import { matchSearch } from '../src/lib/search.js';

test('ranks exact, prefix, word prefix and substring matches', () => {
	const names = ['Fireproof', 'Wildfire', 'Fire', 'Fae Fire', 'Ice'];
	expect(
		matchSearch(
			names.map(name => ({ name })),
			'F\u00cdRE',
		).map(entry => entry.name),
	).toEqual(['Fire', 'Fireproof', 'Fae Fire', 'Wildfire']);
});

test('folds apostrophes and Warcraft III colors and requires two characters', () => {
	const entries = [{ name: "|cffaabbccR\u00f3gu\u00e9's Blade|r" }];
	expect(matchSearch(entries, 'ROGUE\u2019S')).toEqual(entries);
	expect(matchSearch(entries, 'r')).toEqual([]);
});
