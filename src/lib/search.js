// Builds compact search records and ranks names in both the build and browser.
import { tooltipToPlainText } from './tooltip.js';

export const MIN_QUERY_LENGTH = 2;

export function searchText(text) {
	return tooltipToPlainText(text)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/['\u2018\u2019\u02bc]/gu, '')
		.toLowerCase();
}

export function matchSearch(entries, query) {
	const needle = searchText(query);
	if (needle.length < MIN_QUERY_LENGTH) return [];
	const groups = { exact: [], prefix: [], word: [], substring: [] };
	for (const entry of entries) {
		const name = searchText(entry.name);
		if (name === needle) {
			groups.exact.push(entry);
		} else if (name.startsWith(needle)) {
			groups.prefix.push(entry);
		} else if (name.split(/[^\p{L}\p{N}]+/u).some(word => word.startsWith(needle))) {
			groups.word.push(entry);
		} else if (name.includes(needle)) {
			groups.substring.push(entry);
		}
	}
	return Object.values(groups).flat();
}

export function specializationAnchor(position) {
	return 'specialization-' + (position + 1);
}

export function buildSearchIndex(classes, shop, glyphs, iconPath) {
	const record = (name, kind, href, icon) => ({ name: tooltipToPlainText(name), kind, href, icon: iconPath(icon) });
	return [
		...classes.flatMap(heroClass => {
			const href = `classes/${heroClass.id}/`;
			return [
				record(heroClass.name, 'Class', href, heroClass.icon),
				...heroClass.specializations.map((spec, position) =>
					record(
						spec.name,
						`${heroClass.name} specialization`,
						href + '#' + specializationAnchor(position),
						heroClass.icon,
					),
				),
				...heroClass.talents.map(talent =>
					record(talent.name, `${heroClass.name} talent`, href + '#talent-' + talent.id, talent.icon),
				),
				...heroClass.abilities.map(ability =>
					record(ability.name, `${heroClass.name} ability`, href + '#ability-' + ability.id, ability.icon),
				),
			];
		}),
		...shop.map(entry => record(entry.name, 'Item', 'items/#item-' + entry.id, entry.icon)),
		...glyphs.map(glyph => record(glyph.name, 'Glyph', 'glyphs/#' + glyph.id, glyph.icon)),
	];
}
