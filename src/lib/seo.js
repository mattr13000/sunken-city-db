// Search titles and descriptions for the public HTML pages.
import { listClasses, mapVersion } from './classes.js';
import { listGlyphs, listShopItems } from './shop.js';

const map = 'Sunken City, the Warcraft III custom map';
const glyphCount = listGlyphs().length;
const itemCount = listShopItems().length;

export const homeSeo = {
	title: 'Sunken City Warcraft 3 – Classes, Talents, Items & Glyphs',
	description:
		`Explore all ${listClasses().length} classes, talents, specializations, ` +
		`${glyphCount} glyphs and ${itemCount} items from ${map}. Updated for ${mapVersion}.`,
};

export const itemsSeo = {
	title: 'Sunken City Items & Recipes – Warcraft 3',
	description: `Browse ${itemCount} shop items and their recipes from ${map}, with combinable category filters.`,
};

export const glyphsSeo = {
	title: 'Sunken City Glyphs & Effects – Warcraft 3',
	description: `Browse all ${glyphCount} glyphs by type and read their in-game effects in ${map}.`,
};

export const masterySeo = {
	title: 'Sunken City Mastery by Specialization – Warcraft 3',
	description: `See what one point of Mastery does for every specialization in ${map}.`,
};

export function classSeo(heroClass) {
	const specializations = heroClass.specializations.map(specialization => specialization.name).join(', ');
	return {
		title: `${heroClass.name} Talents & Abilities – Sunken City Warcraft 3`,
		description:
			`${heroClass.name} talents, abilities and Mastery in Sunken City for Warcraft III. ` +
			`Specializations: ${specializations}.`,
	};
}
