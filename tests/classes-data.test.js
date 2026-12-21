// Integrity of the extracted database: every class the site renders has the fields its pages rely on.
import { describe, expect, it } from 'vitest';

import database from '../src/data/classes.json';
import { findClass, groupClassesByAttribute, iconSpriteStyle, listClasses } from '../src/lib/classes.js';

const PLAYABLE_CLASS_COUNT = 21;
const CLASSES_PER_ATTRIBUTE = 7;
const MINIMUM_TALENTS = 15;
const MAXIMUM_TALENTS = 18;
const ICON_SIZE_IN_PIXELS = 40;
const iconCount = database.icons.columns * database.icons.rows;

describe('class database', () => {
	it('lists the 21 playable classes, 7 per attribute', () => {
		expect(listClasses()).toHaveLength(PLAYABLE_CLASS_COUNT);
		for (const group of groupClassesByAttribute()) {
			expect(group.classes).toHaveLength(CLASSES_PER_ATTRIBUTE);
		}
	});

	it('gives every class a unique URL id and a colour', () => {
		const ids = listClasses().map(heroClass => heroClass.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const heroClass of listClasses()) {
			expect(heroClass.id).toMatch(/^[a-z0-9-]+$/);
			expect(heroClass.color).toMatch(/^#[0-9a-f]{6}$/);
		}
	});

	it('gives every specialization a Mastery effect', () => {
		for (const heroClass of listClasses()) {
			expect(heroClass.specializations.length).toBeGreaterThanOrEqual(2);
			for (const spec of heroClass.specializations) {
				expect(spec.mastery.length, `${heroClass.name} ${spec.name}`).toBeGreaterThan(0);
			}
		}
	});

	it('keeps talents named, described and on page 1 or 2, without the page buttons', () => {
		for (const heroClass of listClasses()) {
			expect(heroClass.talents.length).toBeGreaterThanOrEqual(MINIMUM_TALENTS);
			expect(heroClass.talents.length).toBeLessThanOrEqual(MAXIMUM_TALENTS);
			for (const talent of heroClass.talents) {
				expect(talent.name).toBeTruthy();
				expect(talent.tooltip).toBeTruthy();
				expect([1, 2]).toContain(talent.page);
				expect(talent.name).not.toMatch(/^(Next|Previous) Page$/);
			}
		}
	});

	it('points every icon inside the atlas or marks it missing', () => {
		const icons = listClasses().flatMap(heroClass => [
			heroClass.icon,
			...heroClass.talents.map(talent => talent.icon),
			...heroClass.abilities.map(ability => ability.icon),
		]);
		for (const icon of icons) {
			expect(icon).toBeGreaterThanOrEqual(-1);
			expect(icon).toBeLessThan(iconCount);
		}
	});
});

describe('findClass and iconSpriteStyle', () => {
	it('finds a class by id and returns null otherwise', () => {
		expect(findClass('rogue')?.name).toBe('Rogue');
		expect(findClass('unknown')).toBeNull();
	});

	it('returns no style for a missing icon', () => {
		expect(iconSpriteStyle(-1, ICON_SIZE_IN_PIXELS, '/icons.jpg')).toBeNull();
		expect(iconSpriteStyle(0, ICON_SIZE_IN_PIXELS, '/icons.jpg')).toContain('background-position:-0px -0px');
	});
});
