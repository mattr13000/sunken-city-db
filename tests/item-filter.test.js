// The combinable shop filter: "all" keeps items holding every selected category (the game's default),
// "any" keeps items holding at least one. The filter round-trips through the page URL.
import { describe, expect, it } from 'vitest';

import {
	MATCH_ALL,
	MATCH_ANY,
	matchesCategories,
	matchesSearch,
	readFilterQuery,
	writeFilterQuery,
} from '../src/lib/item-filter.js';
import { listCategories, listShopItems } from '../src/lib/shop.js';

const ARMOR_AND_HEALTH = ['armor', 'health'];
const knownIds = listCategories().map(category => category.id);

describe('matchesCategories', () => {
	it('keeps every item when nothing is selected', () => {
		expect(matchesCategories(['armor'], [], MATCH_ALL)).toBe(true);
		expect(matchesCategories([], [], MATCH_ANY)).toBe(true);
	});

	it('needs every selected category in "all" mode', () => {
		expect(matchesCategories(['armor', 'health', 'mana'], ARMOR_AND_HEALTH, MATCH_ALL)).toBe(true);
		expect(matchesCategories(['armor'], ARMOR_AND_HEALTH, MATCH_ALL)).toBe(false);
	});

	it('needs one selected category in "any" mode', () => {
		expect(matchesCategories(['health'], ARMOR_AND_HEALTH, MATCH_ANY)).toBe(true);
		expect(matchesCategories(['mana'], ARMOR_AND_HEALTH, MATCH_ANY)).toBe(false);
	});

	it('narrows the real shop when categories add up in "all" mode and widens it in "any" mode', () => {
		const count = (selected, mode) =>
			listShopItems().filter(shopItem => matchesCategories(shopItem.categories, selected, mode)).length;
		const armorOnly = count(['armor'], MATCH_ALL);
		expect(count(ARMOR_AND_HEALTH, MATCH_ALL)).toBeLessThanOrEqual(armorOnly);
		expect(count(ARMOR_AND_HEALTH, MATCH_ANY)).toBeGreaterThanOrEqual(armorOnly);
	});
});

describe('matchesSearch', () => {
	it('ignores case and surrounding spaces, and an empty query matches', () => {
		expect(matchesSearch('Plate Bar +2 Armor', '  plate ')).toBe(true);
		expect(matchesSearch('Plate Bar', 'ring')).toBe(false);
		expect(matchesSearch('Plate Bar', '')).toBe(true);
	});
});

describe('filter query', () => {
	it('reads categories, mode and search, dropping unknown categories', () => {
		expect(readFilterQuery('?categories=armor,nope,health&match=any&q=ring', knownIds)).toEqual({
			categories: ARMOR_AND_HEALTH,
			mode: MATCH_ANY,
			query: 'ring',
		});
		expect(readFilterQuery('', knownIds)).toEqual({ categories: [], mode: MATCH_ALL, query: '' });
	});

	it('writes a short query that reads back the same', () => {
		const filter = { categories: ARMOR_AND_HEALTH, mode: MATCH_ANY, query: 'iron ring' };
		const search = writeFilterQuery(filter);
		expect(search).toBe('?categories=armor,health&match=any&q=iron+ring');
		expect(readFilterQuery(search, knownIds)).toEqual(filter);
		expect(writeFilterQuery({ categories: [], mode: MATCH_ALL, query: '' })).toBe('');
	});
});

it('round trips a known shop type and drops unknown types', () => {
	const filter = readFilterQuery('?type=epic&q=ring', knownIds);
	expect(filter.type).toBe('epic');
	expect(writeFilterQuery(filter)).toBe('?type=epic&q=ring');
	expect(readFilterQuery('?type=invalid', knownIds).type).toBeUndefined();
});
