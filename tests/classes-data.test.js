// Integrity of the extracted database: every class the site renders has the fields its pages rely on.
import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { findClass, groupClassesByAttribute, listClasses } from '../src/lib/classes.js';
import { iconUrl } from '../src/lib/icons.js';

const PLAYABLE_CLASS_COUNT = 21;
const CLASSES_PER_ATTRIBUTE = 7;
const MINIMUM_TALENTS = 15;
const MAXIMUM_TALENTS = 18;
const SPECIALIZATION_REPLACEMENT_COUNT = 21;
const SPECIALIZATION_COUNT = 59;
const EXTRA_ABILITY_COUNT = 24;
const EXTRA_ABILITIES = {
	warrior: ['A0KS'],
	paladin: ['A08S', 'A0JL'],
	'death-knight': ['A0I9'],
	monk: ['A0FE', 'A0QV'],
	tidewarrior: ['A0HI'],
	'dragon-sentinel': ['A0HW', 'A0B4'],
	rogue: ['A0JP'],
	hunter: ['A0HC'],
	windmaster: ['A021'],
	'feral-druid': ['A0MN'],
	berserker: ['A0L0', 'A016', 'A004'],
	'demon-hunter': ['A0CK'],
	siren: ['A0D2'],
	priest: ['A0CP', 'A0KI', 'A0GS'],
	mage: ['A04Z'],
	necromancer: ['A0BS'],
	'witch-doctor': ['A0QN'],
};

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

	it('lists both abilities named by each specialization replacement', () => {
		const aliases = { Backdraft: 'Backdraft (Fire)', 'Tree of Life': 'Tree of Life Form' };
		let replacements = 0;
		for (const heroClass of listClasses()) {
			const names = heroClass.abilities.map(ability => ability.name);
			for (const effect of heroClass.specializations.flatMap(spec => spec.effects)) {
				const match = effect.match(/Replaces \|c[\da-f]{8}(.+?)\|r with \|c[\da-f]{8}(.+?)\|r/i);
				if (!match) continue;
				replacements++;
				for (const name of match.slice(1)) {
					expect(names, heroClass.name).toContain(aliases[name] ?? name);
				}
			}
		}
		expect(replacements).toBe(SPECIALIZATION_REPLACEMENT_COUNT);
	});

	it('gives every ability a name and a tooltip', () => {
		for (const heroClass of listClasses()) {
			for (const ability of heroClass.abilities) {
				expect(ability.name.trim(), ability.id).toBeTruthy();
				expect(ability.tooltip.trim(), ability.id).toBeTruthy();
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

	it('points every icon to an extracted file or marks it missing', () => {
		const names = listClasses()
			.flatMap(heroClass => [
				heroClass.icon,
				...heroClass.specializations.map(spec => spec.icon),
				...heroClass.talents.map(talent => talent.icon),
				...heroClass.abilities.map(ability => ability.icon),
			])
			.filter(Boolean);
		const missingFiles = names.filter(
			iconName => !existsSync(new URL(`../public${iconUrl(iconName)}`, import.meta.url)),
		);
		expect(names.length).toBeGreaterThan(0);
		expect(missingFiles).toEqual([]);
	});

	it('gives each hero and specialization an icon except the Tidewarrior Guardian', () => {
		expect(listClasses().every(heroClass => heroClass.icon)).toBe(true);
		const specs = listClasses().flatMap(heroClass => heroClass.specializations);
		expect(specs).toHaveLength(SPECIALIZATION_COUNT);
		expect(specs.filter(spec => !spec.icon)).toEqual([expect.objectContaining({ name: 'Guardian', icon: null })]);
		expect(findClass('tidewarrior').specializations).toEqual([
			expect.objectContaining({ name: 'Myrmidon', icon: 'btnguardianspec' }),
			expect.objectContaining({ name: 'Guardian', icon: null }),
		]);
	});

	it('appends the additional unit abilities and filters stale and generic abilities', () => {
		expect(Object.values(EXTRA_ABILITIES).flat()).toHaveLength(EXTRA_ABILITY_COUNT);
		for (const [id, abilityIds] of Object.entries(EXTRA_ABILITIES)) {
			const added = findClass(id).abilities.slice(-abilityIds.length);
			expect(added.map(ability => ability.id)).toEqual(abilityIds);
			expect(added.every(ability => ability.icon)).toBe(true);
		}
		for (const ability of listClasses().flatMap(heroClass => heroClass.abilities)) {
			expect(['A06A', 'A0BU', 'A0H2']).not.toContain(ability.id);
			expect(['Attribute Bonus', 'Inspect']).not.toContain(ability.name);
			for (const value of [ability.mana, ability.cooldown]) {
				expect(value === null || (Number.isFinite(value) && value > 0)).toBe(true);
			}
		}
	});

	it('records rank one Hunter costs and cooldowns, including each Call Pet variant', () => {
		expect(findClass('hunter').abilities.map(({ name, mana, cooldown }) => ({ name, mana, cooldown }))).toEqual([
			{ name: 'Call Pet', mana: 30, cooldown: 30 },
			{ name: 'Steel Trap', mana: 20, cooldown: 7 },
			{ name: 'Serpent Sting', mana: 15, cooldown: 8 },
			{ name: 'Bestial Wrath', mana: 20, cooldown: 15 },
			{ name: 'Multi-Shot', mana: 10, cooldown: 7 },
			{ name: 'Call Pet', mana: 30, cooldown: 30 },
			{ name: 'Call Pet', mana: 30, cooldown: 30 },
			{ name: 'Aspect of the Eagle', mana: null, cooldown: null },
		]);
	});

	it('drops the empty cooldown line the game fills at runtime', () => {
		const tooltips = listClasses().flatMap(heroClass => heroClass.abilities.map(ability => ability.tooltip));
		expect(tooltips.filter(tooltip => /Cooldown: ?(\|r)?\s*$/.test(tooltip))).toEqual([]);
	});
});

describe('findClass', () => {
	it('finds a class by id and returns null otherwise', () => {
		expect(findClass('rogue')?.name).toBe('Rogue');
		expect(findClass('unknown')).toBeNull();
	});
});
