// Search titles and descriptions for the public HTML pages. The home also shows its description as the introduction.
import { listClasses, mapVersion } from './classes.js';
import { listDrops } from './drops.js';
import { listGlyphs, listShopItems } from './shop.js';

const mapLabel = 'Sunken City, the Warcraft III custom map';
const glyphCount = listGlyphs().length;
const itemCount = listShopItems().length;

export const homeSeo = {
	title: 'Sunken City Warcraft 3 – Classes, Talents, Items & Glyphs',
	description:
		`Explore all ${listClasses().length} classes, talents, specializations, ` +
		`${glyphCount} glyphs and ${itemCount} items from ${mapLabel}. Updated for ${mapVersion}.`,
};

export const itemsSeo = {
	breadcrumbName: 'Items',
	title: 'Sunken City Items & Recipes – Warcraft 3',
	description: `Browse ${itemCount} shop items and their recipes from ${mapLabel}, with combinable category filters.`,
};

export const glyphsSeo = {
	breadcrumbName: 'Glyphs',
	title: 'Sunken City Glyphs & Effects – Warcraft 3',
	description: `Browse all ${glyphCount} glyphs by type and read their in-game effects in ${mapLabel}.`,
};

export const dropsSeo = {
	breadcrumbName: 'Drops & rewards',
	title: 'Sunken City Drops & Rewards ? Warcraft 3',
	description: `Find the effects and sources of ${listDrops().length} drops and quest rewards in ${mapLabel}.`,
};

export const masterySeo = {
	breadcrumbName: 'Mastery',
	title: 'Sunken City Mastery by Specialization – Warcraft 3',
	description: `See what one point of Mastery does for every specialization in ${mapLabel}.`,
};

export function classSeo(heroClass) {
	const specializations = heroClass.specializations.map(specialization => specialization.name).join(', ');
	return {
		breadcrumbName: heroClass.name,
		title: `${heroClass.name} Talents & Abilities – Sunken City Warcraft 3`,
		description:
			`${heroClass.name} talents, abilities and Mastery in Sunken City for Warcraft III. ` +
			`Specializations: ${specializations}.`,
	};
}

// Home-to-page trail for search engines. The home has none. Escaping < keeps the JSON inside its script tag.
export function breadcrumbJson(home, canonical, name) {
	if (canonical.href === home.href) return undefined;
	if (!name?.trim()) throw new Error(`Missing breadcrumb name for ${canonical.href}`);
	const pages = [
		['Sunken City DB', home.href],
		[name, canonical.href],
	];
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: pages.map(([pageName, url], index) => ({
			'@type': 'ListItem',
			position: index + 1,
			name: pageName,
			// oxlint-disable-next-line id-denylist -- Schema.org names this property.
			item: url,
		})),
	}).replaceAll('<', '\\u003c');
}
