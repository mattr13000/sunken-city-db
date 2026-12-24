// Read-only access to extracted equipment in display order.
import dropData from '../data/drops.json';

const GROUP_ORDER = ['legendary', 'unique', 'quest', 'class', 'epic'];
const drops = Object.freeze(dropData.items.map(drop => Object.freeze({ ...drop, stats: Object.freeze(drop.stats) })));

export function listDrops() {
	return drops;
}

export function groupDrops() {
	return GROUP_ORDER.map(group => ({
		group,
		items: drops.filter(drop => drop.group === group),
	}));
}
