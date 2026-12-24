// Verify the extracted equipment records and their links to classes and icons.
import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import classData from '../src/data/classes.json';
import { groupDrops, listDrops } from '../src/lib/drops.js';
import { listShopItems } from '../src/lib/shop.js';

describe('equipment drops', () => {
	it('lists the five groups in display order with their expected counts', () => {
		const expectedCounts = { legendary: 9, unique: 6, quest: 8, class: 99, epic: 174 };
		expect(groupDrops().map(({ group, items }) => [group, items.length])).toEqual(Object.entries(expectedCounts));
		expect(groupDrops().flatMap(({ items }) => items)).toEqual(listDrops());
	});

	it('provides unique equipment with valid classes, tooltips and icons', () => {
		const drops = listDrops();
		expect(drops.find(drop => drop.id === 'I052').tooltip).toMatch(/\|c[\da-f]{8}/i);
		const classIds = new Set(classData.classes.map(item => item.id));
		const shopIds = new Set(listShopItems().map(item => item.id));
		expect(new Set(drops.map(item => item.id)).size).toBe(drops.length);

		for (const item of drops) {
			expect(item.id).toMatch(/^\w{4}$/);
			expect(item.name).toBeTruthy();
			expect(['legendary', 'epic', 'rare', 'uncommon']).toContain(item.rarity);
			expect(item.tooltip).toBeTruthy();
			expect(item.tooltip).not.toMatch(/^\|c[\da-f]{8}Quest Reward\|r/i);
			expect(item.icon).toBeTruthy();
			expect(existsSync(`public/icons/${item.icon}.webp`)).toBe(true);
			expect(shopIds.has(item.id)).toBe(false);
			if (item.group === 'class') {
				expect(classIds.has(item.classId)).toBe(true);
			} else {
				expect(item.classId).toBeNull();
			}
			if (['legendary', 'unique', 'quest'].includes(item.group)) {
				expect(item.source).toBeTruthy();
			}
		}
	});

	it('indexes positive stat bonuses by their category ids', () => {
		const expectedCounts = {
			haste: 65,
			health: 60,
			mastery: 54,
			mana: 51,
			'attack-speed': 49,
			'attack-damage': 50,
			'all-stats': 34,
		};
		for (const [stat, count] of Object.entries(expectedCounts)) {
			expect(listDrops().filter(item => item.stats.includes(stat))).toHaveLength(count);
		}
		for (const name of ['The Blockade', 'Mind Amplifier X-8000']) {
			expect(listDrops().find(item => item.name === name).stats).toEqual([]);
		}
	});
});
