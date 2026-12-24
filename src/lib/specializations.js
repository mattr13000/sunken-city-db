// Derive ability ownership and talent requirements from a single hero record.
import { tooltipToPlainText } from './tooltip.js';

const abilityAliases = { Backdraft: 'Backdraft (Fire)', 'Tree of Life': 'Tree of Life Form' };
// Inner Faith swaps in the map trigger without a matching specialization effect line.
const innerFaithPositions = new Map([
	['A0CP', 0],
	['A0KI', 1],
	['A0GS', 2],
]);

const partialTalents = new Set([
	'I0OD', // Illusions still trigger from other abilities.
	'I0PB', // Basic attack critical strikes can still throw a glaive.
	'I08D', // The Hunt can still trigger Singularity.
	'I0JY', // The Starfire cooldown reduction still applies.
	'I0S2', // Attacks can still proc Overclocking outside Exosuit.
	'I0KJ', // The physical damage bonus still applies.
	'I0Q0', // Berserk still grants its shapeshift bonuses.
	'I0KM', // The talent still enhances the forms available to the hero.
	'I0TQ', // The rain still deals damage without Backdraft procs.
	'I0PM', // The critical strike damage bonus still applies.
	'I0PK', // Haunt still ticks faster.
	'I0LE', // Final Service still grants a Blood Globe.
	'I0UP', // Any damage can still spawn a Hydra: the map does not check for the ability.
	'I0TF', // The Attack Speed and Critical Strike bonuses still apply.
]);

const requiredAbilities = {
	I0HP: ['Void Rift'],
	I0RU: ['Bear Form'],
};

function replacementsFor(specializations) {
	return specializations.flatMap(({ effects }, position) =>
		effects.flatMap(effect => {
			const match = tooltipToPlainText(effect).match(/^Replaces (.+?) with (.+)\.$/);
			if (!match) return [];
			const [, from, to] = match;
			return [{ position, effect, from: abilityAliases[from] ?? from, to: abilityAliases[to] ?? to }];
		}),
	);
}

function abilityOwnership(hero, replacements) {
	const positions = hero.specializations.map((_, position) => position);
	const variantsSeen = new Map();

	return hero.abilities.map(ability => {
		const broughtBy = replacements.filter(swap => swap.to === ability.name);
		const replacedBy = replacements.filter(swap => swap.from === ability.name);
		const variant = variantsSeen.get(ability.name) ?? 0;
		variantsSeen.set(ability.name, variant + 1);

		let owners = positions.filter(position => !replacedBy.some(swap => swap.position === position));
		if (broughtBy.length) {
			owners = broughtBy.map(swap => swap.position);
		} else if (hero.id === 'priest' && innerFaithPositions.has(ability.id)) {
			owners = [innerFaithPositions.get(ability.id)];
		} else if (hero.abilities.filter(record => record.name === ability.name).length === positions.length) {
			owners = [variant];
		}

		return {
			ability,
			positions: owners,
			replaces: broughtBy[0]?.from ?? null,
			missingFrom: hero.specializations
				.filter((_, position) => !owners.includes(position))
				.map(spec => spec.name),
		};
	});
}

export function groupAbilities(hero) {
	const replacements = replacementsFor(hero.specializations);
	const abilities = abilityOwnership(hero, replacements);
	return {
		common: abilities.filter(entryAbility => entryAbility.positions.length !== 1),
		specializations: hero.specializations.map(({ name, effects }, position) => {
			const ownAbilities = abilities.filter(
				entryAbility => entryAbility.positions.length === 1 && entryAbility.positions[0] === position,
			);
			const shownEffects = replacements.filter(
				swap =>
					swap.position === position &&
					ownAbilities.some(entryAbility => entryAbility.ability.name === swap.to),
			);
			return {
				name,
				position,
				abilities: ownAbilities,
				effects: effects.filter(effect => !shownEffects.some(swap => swap.effect === effect)),
			};
		}),
	};
}

function namesAbility(text, name) {
	const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const alias = Object.keys(abilityAliases).find(alias => abilityAliases[alias] === name);
	const names = alias ? [name, alias] : [name];
	return new RegExp(`\\b(?:${names.map(escape).join('|')})s?(?!\\w)`, 'i').test(text);
}

export function talentRequirements(hero) {
	const replacements = replacementsFor(hero.specializations);
	const swappedNames = new Set(replacements.flatMap(({ from, to }) => [from, to]));
	const swapped = abilityOwnership(hero, replacements).filter(
		entryAbility =>
			swappedNames.has(entryAbility.ability.name) && entryAbility.positions.length < hero.specializations.length,
	);

	return hero.talents.map(talent => {
		const text = tooltipToPlainText(talent.tooltip);
		const needsAny = partialTalents.has(talent.id)
			? []
			: (requiredAbilities[talent.id] ??
				swapped
					.filter(entryAbility => namesAbility(text, entryAbility.ability.name))
					.map(entryAbility => entryAbility.ability.name));
		const unusableIn = hero.specializations
			.map((_, position) => position)
			.filter(
				position =>
					needsAny.length &&
					!swapped.some(
						entryAbility =>
							needsAny.includes(entryAbility.ability.name) && entryAbility.positions.includes(position),
					),
			);
		return { talent, needsAny, unusableIn };
	});
}

const hotkeyOrder = ['D', 'F', 'Q', 'W', 'E', 'R'];

function abilityOrder({ ability }) {
	if (!ability.hotkey) return hotkeyOrder.length + 1;
	const index = hotkeyOrder.indexOf(ability.hotkey);
	return index < 0 ? hotkeyOrder.length : index;
}

export function specializationAbilities(hero, groups = groupAbilities(hero)) {
	return groups.specializations.map(({ abilities, position }) =>
		[...groups.common.filter(entry => entry.positions.includes(position)), ...abilities].sort(
			(left, right) => abilityOrder(left) - abilityOrder(right),
		),
	);
}
