// Verify specialization ownership and talent requirements against the extracted heroes.
import { describe, expect, it } from 'vitest';

import { listClasses } from '../src/lib/classes.js';
import { groupAbilities, talentRequirements } from '../src/lib/specializations.js';

const PLAYABLE_CLASS_COUNT = 21;
const exceptionIds = ['I0OD', 'I0PB', 'I08D', 'I0JY', 'I0S2', 'I0KJ', 'I0Q0', 'I0KM', 'I0TQ', 'I0PM', 'I0PK', 'I0LE'];
const markedNames = [
	'Pestilence',
	'Worldbreaker',
	'Heated Shield',
	'Blazing Strikes',
	'Lifeblossom',
	'Oiled Munition',
	'Unstable Core',
	'Electric Discharge',
	'Raging Storm',
	'Shredding Wind',
	'Piercing Gust',
	'Grizzly Bear',
	'Lunar Inspiration',
	'Consume',
	'Storm Infusion',
	'Molten Blast',
	'Elemental Fury',
	'Spirit Call',
	'Moon and Stars',
	'Dark Torment',
	'Psychic Link',
	'Tears of the Gods',
	'Holy Waters',
	'Empyreal Blaze',
	'Blinding Light',
	'Cosmic Horrors',
	'Ice Shards',
	'Lava Spawn',
	'Burning Fury',
	'Chaotic Energies',
	'Malefic Grasp',
	'Unstable Affliction',
	'Tiki Army',
	'Venom Rush',
];

const heroes = listClasses();
const hero = name => heroes.find(entry => entry.name === name);

describe('groupAbilities', () => {
	it('lists every ability once for all 21 heroes', () => {
		expect(heroes).toHaveLength(PLAYABLE_CLASS_COUNT);
		for (const entry of heroes) {
			const { common, specializations } = groupAbilities(entry);
			const grouped = [...common, ...specializations.flatMap(spec => spec.abilities)];
			expect(grouped.map(entryAbility => entryAbility.ability.id).sort(), entry.name).toEqual(
				entry.abilities.map(ability => ability.id).sort(),
			);
		}
	});

	it('moves Cleansing Fire to Emerald and keeps Burnout common with its exclusion', () => {
		const { common, specializations } = groupAbilities(hero('Dragon Sentinel'));
		const emerald = specializations.find(spec => spec.name === 'Emerald');
		expect(emerald.abilities.map(entryAbility => entryAbility.ability.name)).toContain('Cleansing Fire');
		expect(emerald.abilities.find(entryAbility => entryAbility.ability.name === 'Cleansing Fire')).toMatchObject({
			positions: [2],
			replaces: 'Burnout',
		});
		expect(emerald.effects.join(' ')).not.toContain('Replaces');
		expect(common.some(entryAbility => entryAbility.ability.name === 'Cleansing Fire')).toBe(false);
		expect(common.find(entryAbility => entryAbility.ability.name === 'Burnout')).toMatchObject({
			positions: [0, 1],
			missingFrom: ['Emerald'],
		});
	});

	it.each([
		['Monk', 'Celestial Wrath'],
		['Hunter', 'Call Pet'],
	])('assigns %s versions in specialization order', (name, abilityName) => {
		const entry = hero(name);
		const variants = entry.abilities.filter(ability => ability.name === abilityName);
		const { specializations } = groupAbilities(entry);
		expect(
			specializations.map(spec =>
				spec.abilities
					.filter(entryAbility => entryAbility.ability.name === abilityName)
					.map(entryAbility => entryAbility.ability),
			),
		).toEqual(variants.map(variant => [variant]));
	});

	it('keeps the original replacement effect if the new ability is missing', () => {
		const entry = hero('Dragon Sentinel');
		const abilities = entry.abilities.filter(ability => ability.name !== 'Cleansing Fire');
		const { specializations } = groupAbilities({ ...entry, abilities });
		expect(specializations[2].effects).toEqual(entry.specializations[2].effects);
	});
});

describe('talentRequirements', () => {
	const requirements = heroes.flatMap(talentRequirements);

	it('marks the complete expected list of talents', () => {
		const marked = requirements.filter(entryAbility => entryAbility.unusableIn.length);
		expect(marked.map(entryAbility => entryAbility.talent.name).sort()).toEqual([...markedNames].sort());
	});

	it('keeps all partially functional talents available', () => {
		const exceptions = requirements.filter(entryAbility => exceptionIds.includes(entryAbility.talent.id));
		expect(exceptions).toHaveLength(exceptionIds.length);
		expect(exceptions.every(entryAbility => entryAbility.unusableIn.length === 0)).toBe(true);
	});

	it.each([
		['Storm Infusion', ['Feral Spirit'], [2]],
		['Cosmic Horrors', ['Void Rift'], [0, 1]],
		['Grizzly Bear', ['Bear Form'], [0, 2]],
		['Unstable Affliction', ['Agony', 'Siphon Life'], [1]],
	])('reports which abilities %s needs and where they are missing', (name, needsAny, unusableIn) => {
		const result = requirements.find(entryAbility => entryAbility.talent.name === name);
		expect([...result.needsAny].sort()).toEqual([...needsAny].sort());
		expect(result.unusableIn).toEqual(unusableIn);
	});
});
