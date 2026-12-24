// Verify specialization ownership and talent requirements against the extracted heroes.
import { describe, expect, it } from 'vitest';

import { findClass, listClasses } from '../src/lib/classes.js';
import { groupAbilities, specializationAbilities, talentRequirements } from '../src/lib/specializations.js';

const PLAYABLE_CLASS_COUNT = 21;

it('gives each Priest specialization exactly its own Inner Faith variant', () => {
	const { common, specializations } = groupAbilities(findClass('priest'));
	const innerFaith = entries => entries.filter(({ ability }) => ability.name.startsWith('Inner Faith: '));
	expect(innerFaith(common)).toEqual([]);
	expect(
		specializations.map(({ name, abilities }) => [
			name,
			innerFaith(abilities).map(({ ability }) => [ability.id, ability.name]),
		]),
	).toEqual([
		['Discipline', [['A0CP', 'Inner Faith: Atonement']]],
		['Holy', [['A0KI', 'Inner Faith: Apotheosis']]],
		['Shadow', [['A0GS', 'Inner Faith: Shadow Form']]],
	]);
});

const exceptionIds = [
	'I0OD',
	'I0PB',
	'I08D',
	'I0JY',
	'I0S2',
	'I0KJ',
	'I0Q0',
	'I0KM',
	'I0TQ',
	'I0PM',
	'I0PK',
	'I0LE',
	'I0UP',
	'I0TF',
];
// Talent name to the positions of the specializations that cannot use it.
const unusableTalents = {
	Pestilence: [0, 1],
	Worldbreaker: [2],
	'Heated Shield': [2],
	Lifeblossom: [0, 1],
	'Oiled Munition': [0, 2],
	'Unstable Core': [1],
	'Electric Discharge': [0, 1],
	'Raging Storm': [2],
	'Shredding Wind': [2],
	'Piercing Gust': [2],
	'Grizzly Bear': [0, 2],
	'Lunar Inspiration': [0, 1],
	Consume: [0, 1],
	'Storm Infusion': [2],
	'Molten Blast': [0, 1],
	'Elemental Fury': [0, 1],
	'Spirit Call': [2],
	'Moon and Stars': [0],
	'Dark Torment': [1],
	'Psychic Link': [1],
	'Tears of the Gods': [0, 2],
	'Holy Waters': [0, 2],
	'Empyreal Blaze': [2],
	'Blinding Light': [2],
	'Cosmic Horrors': [0, 1],
	'Ice Shards': [1, 2],
	'Burning Fury': [0, 1],
	'Chaotic Energies': [0, 2],
	'Malefic Grasp': [0, 1],
	'Unstable Affliction': [1],
	'Tiki Army': [0],
	'Venom Rush': [0],
};
// Hero, ability, positions of its owners, replaced ability, specializations without it.
const swappedAbilities = [
	['Death Knight', 'Empower Rune Weapon', [0, 1], null, ['Unholy']],
	['Death Knight', 'Plaguebearer', [2], 'Empower Rune Weapon', ['Frost', 'Blood']],
	['Monk', 'Celestial Wrath', [0], null, ['Brewmaster', 'Mistweaver']],
	['Monk', 'Celestial Wrath', [1], null, ['Windwalker', 'Mistweaver']],
	['Monk', 'Celestial Wrath', [2], null, ['Windwalker', 'Brewmaster']],
	['Dragon Sentinel', 'Burnout', [0, 1], null, ['Emerald']],
	['Dragon Sentinel', 'Cleansing Fire', [2], 'Burnout', ['Ruby', 'Obsidian']],
	['Tinker', 'Ion Grenade', [0, 2], null, ['Demolitions']],
	['Tinker', 'Master Engineer', [0, 1], null, ['Nanotech']],
	['Tinker', 'Napalm', [1], 'Ion Grenade', ['Engineering', 'Nanotech']],
	['Tinker', 'Exosuit', [2], 'Master Engineer', ['Engineering', 'Demolitions']],
	['Rogue', 'Sinister Strike', [0], null, ['Combat']],
	['Rogue', 'Dispatch', [1], 'Sinister Strike', ['Subtlety']],
	['Hunter', 'Call Pet', [0], null, ['Beast Mastery', 'Survival']],
	['Hunter', 'Call Pet', [1], null, ['Marksmanship', 'Survival']],
	['Hunter', 'Call Pet', [2], null, ['Marksmanship', 'Beast Mastery']],
	['Windmaster', 'Windstorm', [0, 1], null, ['Combat']],
	['Windmaster', 'Wind Walk', [2], 'Windstorm', ['Upheaval', 'Storm']],
	['Feral Druid', 'Ferocity', [0], null, ['Guardian', 'Savage']],
	['Feral Druid', 'Bear Form', [1], 'Ferocity', ['Primal', 'Savage']],
	['Feral Druid', 'Cat Form', [2], 'Ferocity', ['Primal', 'Guardian']],
	['Demon Hunter', 'Eye Beam', [0], null, ['Vengeance', 'Devourer']],
	['Demon Hunter', 'Demon Spikes', [1], 'Eye Beam', ['Havoc', 'Devourer']],
	['Demon Hunter', 'Collapsing Star', [2], 'Eye Beam', ['Havoc', 'Vengeance']],
	['Shaman', 'Feral Spirit', [0, 1], null, ['Elemental']],
	['Shaman', 'Lava Burst', [2], 'Feral Spirit', ['Restoration', 'Enhancement']],
	['Druid', 'Tree of Life Form', [0], null, ['Balance']],
	['Druid', 'Starfall', [1], 'Tree of Life Form', ['Restoration']],
	['Priest', 'Radiance', [0, 1], null, ['Shadow']],
	['Priest', 'Shadow Word: Pain', [0, 2], null, ['Holy']],
	['Priest', 'Inner Faith: Atonement', [0], null, ['Holy', 'Shadow']],
	['Priest', 'Lightwell', [1], 'Shadow Word: Pain', ['Discipline', 'Shadow']],
	['Priest', 'Inner Faith: Apotheosis', [1], null, ['Discipline', 'Shadow']],
	['Priest', 'Void Rift', [2], 'Radiance', ['Discipline', 'Holy']],
	['Priest', 'Inner Faith: Shadow Form', [2], null, ['Discipline', 'Holy']],
	['Mage', 'Blizzard', [0], null, ['Arcane', 'Fire']],
	['Mage', 'Evocation', [1], 'Blizzard', ['Frost', 'Fire']],
	['Mage', 'Hydra', [2], 'Blizzard', ['Frost', 'Arcane']],
	['Necromancer', 'Raise Dead', [0, 1], null, ['Essence']],
	['Necromancer', 'Teeth', [2], 'Raise Dead', ['Bone', 'Blood']],
	['Warlock', 'Backdraft (Fire)', [0, 1], null, ['Affliction']],
	['Warlock', 'Agony', [0, 2], null, ['Destruction']],
	['Warlock', 'Chaos Bolt', [1], 'Agony', ['Demonology', 'Affliction']],
	['Warlock', 'Siphon Life', [2], 'Backdraft (Fire)', ['Demonology', 'Destruction']],
	['Witch Doctor', 'Voodoo Ward', [0], 'Poison Ward', ['Poison']],
	['Witch Doctor', 'Poison Ward', [1], 'Voodoo Ward', ['Voodoo']],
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

	it('gives every swapped ability its owners, the ability it replaces and the specializations without it', () => {
		const swapped = heroes.flatMap(entry => {
			const { common, specializations } = groupAbilities(entry);
			return [...common, ...specializations.flatMap(spec => spec.abilities)]
				.filter(entryAbility => entryAbility.missingFrom.length)
				.map(({ ability, positions, replaces, missingFrom }) => [
					entry.name,
					ability.name,
					positions,
					replaces,
					missingFrom,
				]);
		});
		expect(swapped).toEqual(swappedAbilities);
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

	it('marks the complete expected list of talents, with the specializations that cannot use them', () => {
		const marked = requirements.filter(entryAbility => entryAbility.unusableIn.length);
		expect(Object.fromEntries(marked.map(({ talent, unusableIn }) => [talent.name, unusableIn]))).toEqual(
			unusableTalents,
		);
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

it('orders Hunter abilities by key with one Call Pet variant and its passive last', () => {
	const lists = specializationAbilities(findClass('hunter'));
	expect(lists.map(list => list[0].ability.id)).toEqual(['A0ME', 'A00N', 'A0MF']);
	for (const list of lists) {
		expect(list.map(({ ability }) => ability.hotkey)).toEqual(['D', 'F', 'Q', 'W', 'E', null]);
		expect(list.at(-1).ability.id).toBe('A0HC');
	}
});

it('lists a replaced ability only for the specializations that can use it', () => {
	const lists = specializationAbilities(findClass('feral-druid'));
	const forms = lists.map(list =>
		list.filter(({ ability }) => ['Ferocity', 'Bear Form', 'Cat Form'].includes(ability.name)),
	);
	expect(forms.map(list => list.map(({ ability, replaces }) => [ability.name, replaces]))).toEqual([
		[['Ferocity', null]],
		[['Bear Form', 'Ferocity']],
		[['Cat Form', 'Ferocity']],
	]);
});
