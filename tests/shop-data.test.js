// Integrity of the extracted glyphs and item shop: the pages and the combinable filters rely on these fields.
import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { iconUrl } from '../src/lib/icons.js';
import {
	GLYPH_TYPE_ORDER,
	countComponents,
	findShopItem,
	groupGlyphsByType,
	groupShopItems,
	listCategories,
	listGlyphs,
	listShopItems,
} from '../src/lib/shop.js';

const GLYPH_COUNT = 32;
const GLYPHS_PER_TYPE = 8;
const SHOP_CATEGORY_COUNT = 28;
const SHOP_ITEM_COUNT = 169;
const RECIPE_COUNT = 103;

function iconFileExists(iconName) {
	return existsSync(new URL(`../public${iconUrl(iconName)}`, import.meta.url));
}

describe('glyphs', () => {
	it('lists the 32 glyphs, 8 per type, without the reset item', () => {
		expect(listGlyphs()).toHaveLength(GLYPH_COUNT);
		for (const group of groupGlyphsByType()) {
			expect(group.glyphs).toHaveLength(GLYPHS_PER_TYPE);
		}
		expect(listGlyphs().map(glyph => glyph.name)).not.toContain('Reset Glyphs');
		expect(listGlyphs().every(glyph => GLYPH_TYPE_ORDER.includes(glyph.type) && glyph.tooltip)).toBe(true);
	});
});

describe('item shop', () => {
	it('lists the 28 filter categories with unique ids', () => {
		const ids = listCategories().map(category => category.id);
		expect(ids).toHaveLength(SHOP_CATEGORY_COUNT);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('gives every shop item a name, a cost and known categories', () => {
		const categoryIds = new Set(listCategories().map(category => category.id));
		expect(listShopItems()).toHaveLength(SHOP_ITEM_COUNT);
		for (const shopItem of listShopItems()) {
			expect(shopItem.name).toBeTruthy();
			expect(shopItem.cost).toBeGreaterThan(0);
			expect(shopItem.categories.length, shopItem.name).toBeGreaterThan(0);
			expect(shopItem.categories.every(categoryId => categoryIds.has(categoryId))).toBe(true);
		}
	});

	it('builds the 103 recipes from items sold in the shop', () => {
		const recipes = listShopItems().filter(shopItem => shopItem.components.length > 0);
		expect(recipes).toHaveLength(RECIPE_COUNT);
		for (const recipe of recipes) {
			expect(recipe.components.every(componentId => findShopItem(componentId))).toBe(true);
		}
	});

	it('finds an item by id and returns null otherwise', () => {
		expect(findShopItem('I021')?.name).toBe('Plate Bar');
		expect(findShopItem('nope')).toBeNull();
	});
});

describe('icons', () => {
	it('has a file for every glyph, item and category icon', () => {
		const names = [...listGlyphs(), ...listShopItems(), ...listCategories()]
			.map(entry => entry.icon)
			.filter(Boolean);
		expect(names.length).toBeGreaterThan(0);
		expect(names.filter(iconName => !iconFileExists(iconName))).toEqual([]);
	});

	it('gives every glyph, item and category an icon, base-game ones included', () => {
		const entriesWithoutIcon = [...listGlyphs(), ...listShopItems(), ...listCategories()].filter(
			entry => !entry.icon,
		);
		expect(entriesWithoutIcon.map(entry => entry.name)).toEqual([]);
	});

	it('returns no URL for an icon missing from the map and the game', () => {
		expect(iconUrl(null)).toBeNull();
		expect(iconUrl('btnplatebar', '/base/')).toBe('/base/icons/btnplatebar.webp');
	});
});

describe('countComponents', () => {
	it('folds repeated recipe components', () => {
		const bracers = findShopItem('I0IK');
		expect(countComponents(bracers).map(({ shopItem, count }) => [shopItem.id, count])).toEqual([
			['I028', 2],
			['I08W', 1],
		]);
	});
});

const RELIC_COUNT = 13;
const EPIC_COUNT = 108;
const RARE_COUNT = 24;
const UNCOMMON_COUNT = 22;

it('groups the shop in reference order', () => {
	expect(groupShopItems().map(({ type, items }) => [type, items.length])).toEqual([
		['relic', RELIC_COUNT],
		['epic', EPIC_COUNT],
		['rare', RARE_COUNT],
		['uncommon', UNCOMMON_COUNT],
		['other', 2],
	]);
	expect(
		groupShopItems()
			.at(-1)
			.items.map(item => item.name)
			.sort(),
	).toEqual(['Endless Treasure Chest', 'Sapphire']);
});
