// Match reference rows and serialize the filters shared by reference tables.
import { matchesSearch } from './item-filter.js';

export function matchesRow(row, { q, spec, ...groups }, position) {
	return (
		(!spec || !row.spec || row.spec.includes(position)) &&
		Object.entries(groups).every(([name, value]) => !value || [row[name]].flat().includes(value)) &&
		matchesSearch(row.text, q)
	);
}

export function readReferenceQuery(search, groups) {
	const params = new URLSearchParams(search);
	const filters = Object.entries(groups).map(([name, options]) => {
		const value = params.get(name);
		return [name, options.includes(value) ? value : ''];
	});
	return { ...Object.fromEntries(filters), q: params.get('q') ?? '' };
}

export function writeReferenceQuery(filters, hash = '', targetHidden = false) {
	const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value.trim()));
	return (params.size ? '?' + params : '') + (targetHidden ? '' : hash);
}
