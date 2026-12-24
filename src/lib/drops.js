// Read-only access to extracted equipment in display order.
import dropData from '../data/drops.json';

import { listCategories } from './shop.js';

const GROUP_LABELS = {
	legendary: 'Legendary',
	unique: 'Unique epics',
	quest: 'Quest rewards',
	class: 'Class epics',
	epic: 'Random epic drops',
};
const drops = Object.freeze(dropData.items.map(drop => Object.freeze({ ...drop, stats: Object.freeze(drop.stats) })));

export function listDrops() {
	return drops;
}

export function groupDrops() {
	return Object.entries(GROUP_LABELS).map(([group, label]) => ({
		label,
		group,
		items: drops.filter(drop => drop.group === group),
	}));
}

export function listDropStats() {
	const categoryNames = new Map(listCategories().map(({ id, name }) => [id, name]));
	return [...new Set(drops.flatMap(drop => drop.stats))]
		.map(value => ({
			value,
			label:
				categoryNames.get(value) ??
				value
					.split('-')
					.map(word => word[0].toUpperCase() + word.slice(1))
					.join(' '),
		}))
		.sort((left, right) => left.label.localeCompare(right.label));
}
