// Covers name normalization and search ranking.
import { expect, test } from 'vitest';
import { listClasses } from '../src/lib/classes.js';
import { listDrops } from '../src/lib/drops.js';
import { buildSearchIndex, matchSearch } from '../src/lib/search.js';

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

test.each([
	['shadow word pain', 'Shadow Word: Pain'],
	['multi shot', 'Multi-Shot'],
	['multishot', 'Multi-Shot'],
	['death  knight', 'Death Knight'],
])('finds "%s" whatever the punctuation and spaces', (query, name) => {
	expect(matchSearch([{ name: 'Rogue' }, { name }], query)).toEqual([{ name }]);
});

test('builds one record per entry, classes first, with its kind and exact address', () => {
	const shaman = {
		id: 'shaman',
		name: 'Shaman',
		icon: 'a',
		specializations: [{ name: 'Elemental' }],
		talents: [{ id: 'T1', name: 'Shared Rage', icon: 'b' }],
		abilities: [{ id: 'A1', name: 'Shock', icon: 'c' }],
	};
	const mage = { ...shaman, id: 'mage', name: 'Mage', specializations: [], talents: [], abilities: [] };
	const shop = [{ id: 'I1', name: 'Shard', icon: 'd' }];
	const index = buildSearchIndex(
		{ classes: [shaman, mage], shop, glyphs: [{ id: 'G1', name: 'Shift', icon: 'e' }] },
		icon => icon,
		[{ id: 'D1', name: 'Shard', group: 'epic', icon: 'f' }],
	);
	expect(index.map(entry => [entry.name, entry.kind, entry.href])).toEqual([
		['Shaman', 'Class', 'classes/shaman/'],
		['Mage', 'Class', 'classes/mage/'],
		['Elemental', 'Shaman specialization', 'classes/shaman/#specialization-1'],
		['Shared Rage', 'Shaman talent', 'classes/shaman/#talent-T1'],
		['Shock', 'Shaman ability', 'classes/shaman/#ability-A1'],
		['Shard', 'Item', 'items/#item-I1'],
		['Shift', 'Glyph', 'glyphs/#G1'],
		['Shard', 'Epic drop', 'drops/#item-D1'],
	]);
	expect(matchSearch(index, 'sha')[0].name).toBe('Shaman');
	expect(matchSearch(index, 'Shard').map(entry => entry.href)).toEqual(['items/#item-I1', 'drops/#item-D1']);
});

test.each([
	['death-knight', 'A038', 'Plaguebearer'],
	['tinker', 'A0C2', 'Napalm'],
	['tinker', 'A0A5', 'Exosuit'],
	['tinker', 'A0C1', 'Master Engineer'],
	['feral-druid', 'A0MQ', 'Bear Form'],
	['feral-druid', 'A0MS', 'Cat Form'],
	['feral-druid', 'A0E8', 'Ferocity'],
	['druid', 'A095', 'Tree of Life Form'],
	['necromancer', 'A0FR', 'Raise Dead'],
	['warlock', 'A0LI', 'Agony'],
])('indexes %s ability %s by name', (classId, abilityId, name) => {
	const index = buildSearchIndex({ classes: listClasses(), shop: [], glyphs: [] }, icon => icon);
	expect(matchSearch(index, name)).toContainEqual(
		expect.objectContaining({ name, href: `classes/${classId}/#ability-${abilityId}` }),
	);
});

test('finds every drop by name with its icon, kind and row address', () => {
	const classes = listClasses();
	const drops = listDrops();
	const index = buildSearchIndex({ classes, shop: [], glyphs: [] }, icon => icon, drops);
	const kinds = {
		legendary: 'Legendary',
		unique: 'Unique epic',
		quest: 'Quest reward',
		epic: 'Epic drop',
	};
	expect(index.filter(entry => entry.href.startsWith('drops/'))).toHaveLength(drops.length);
	for (const { id, name, icon, group, classId } of drops) {
		const kind =
			group === 'class' ? `${classes.find(heroClass => heroClass.id === classId).name} epic` : kinds[group];
		expect(matchSearch(index, name)).toContainEqual(
			expect.objectContaining({ kind, href: 'drops/#item-' + id, icon }),
		);
	}
});
