// Read-only access to the extracted glyphs and item shop (src/data/glyphs.json and items.json, from tools/extract).

import glyphData from '../data/glyphs.json' with { type: 'json' };
import itemData from '../data/items.json' with { type: 'json' };

export const GLYPH_TYPE_ORDER = ['Offensive', 'Defensive', 'Support', 'Utility'];

export function listGlyphs() {
	return glyphData.glyphs;
}

export function groupGlyphsByType() {
	return GLYPH_TYPE_ORDER.map(type => ({
		type,
		glyphs: glyphData.glyphs.filter(glyph => glyph.type === type),
	}));
}

export function listCategories() {
	return itemData.categories;
}

// Categories split into the shop's "Stats" and "Traits" groups, each with the number of items it holds.
export function groupCategories() {
	return ['Stats', 'Traits'].map(name => ({
		name,
		categories: itemData.categories
			.filter(category => category.group === name)
			.map(category => ({
				...category,
				itemCount: itemData.items.filter(shopItem => shopItem.categories.includes(category.id)).length,
			})),
	}));
}

export function listShopItems() {
	return itemData.items;
}

export function findShopItem(itemId) {
	return itemData.items.find(shopItem => shopItem.id === itemId) ?? null;
}

// Shop items this item is a component of, for the "Used in" line.
export function listRecipesUsing(itemId) {
	return itemData.items.filter(shopItem => shopItem.components.includes(itemId));
}

// Recipe components with repeats folded: ['I028', 'I028', 'I08W'] -> [{ shopItem: Ancient Amulet, count: 2 }, ...].
export function countComponents(shopItem) {
	const counts = new Map();
	for (const componentId of shopItem.components) {
		counts.set(componentId, (counts.get(componentId) ?? 0) + 1);
	}
	return [...counts].map(([componentId, count]) => ({ shopItem: findShopItem(componentId), count }));
}

const SHOP_TYPES = [
	{ type: 'relic', label: 'Relics' },
	{ type: 'epic', label: 'Epic', color: '#7c2abb' }, // color-literal-ok -- extracted item classification
	{ type: 'rare', label: 'Rare', color: '#1e53c9' }, // color-literal-ok -- extracted item classification
	{ type: 'uncommon', label: 'Uncommon', color: '#40da00' }, // color-literal-ok -- extracted item classification
	{ type: 'other', label: 'Other' },
];

export function groupShopItems() {
	const groups = SHOP_TYPES.map(({ type, label }) => ({ type, label, items: [] }));
	for (const [position, shopItem] of listShopItems().entries()) {
		const index =
			shopItem.kind !== 'Shop Item'
				? 0
				: SHOP_TYPES.findIndex(group => group.color && group.color === shopItem.color);
		(groups[index] ?? groups.at(-1)).items.push({ ...shopItem, position });
	}
	return groups;
}
