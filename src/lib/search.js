// Builds compact search records and ranks names in both the build and browser.
import { tooltipToPlainText } from './tooltip.js';

export const MIN_QUERY_LENGTH = 2;

// Lower case, without accents or apostrophes, and with other punctuation as single spaces.
export function searchText(text) {
	return tooltipToPlainText(text)
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/['\u2018\u2019\u02bc]/gu, '')
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim()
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
		} else if (name.includes(' ' + needle)) {
			groups.word.push(entry);
		} else if (name.includes(needle)) {
			groups.substring.push(entry);
		}
	}
	const matches = Object.values(groups).flat();
	if (matches.length) return matches;
	// "multishot" finds Multi-Shot.
	const joined = text => searchText(text).replaceAll(' ', '');
	return entries.filter(entry => joined(entry.name).includes(joined(query)));
}

export function specializationAnchor(position) {
	return 'specialization-' + (position + 1);
}

export function buildSearchIndex({ classes, shop, glyphs }, iconPath, drops = []) {
	const classNames = new Map(classes.map(({ id, name }) => [id, name]));
	const dropKinds = {
		legendary: 'Legendary',
		unique: 'Unique epic',
		quest: 'Quest reward',
		epic: 'Epic drop',
	};
	const record = (name, kind, href, icon) => ({ name: tooltipToPlainText(name), kind, href, icon: iconPath(icon) });
	// Classes come first: results of the same rank keep this order.
	return [
		...classes.map(heroClass => record(heroClass.name, 'Class', `classes/${heroClass.id}/`, heroClass.icon)),
		...classes.flatMap(heroClass => {
			const href = `classes/${heroClass.id}/`;
			return [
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
		...drops.map(drop =>
			record(
				drop.name,
				drop.group === 'class' ? `${classNames.get(drop.classId)} epic` : dropKinds[drop.group],
				'drops/#item-' + drop.id,
				drop.icon,
			),
		),
	];
}
