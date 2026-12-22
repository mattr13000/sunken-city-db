// Public routes relative to the project base, shared by the sitemap and page metadata.
import { listClasses } from './classes.js';

export const homeRoute = '';
export const itemsRoute = 'items/';
export const glyphsRoute = 'glyphs/';
export const masteryRoute = 'mastery/';

export function classRoute(id) {
	return `classes/${id}/`;
}

export function listRoutes() {
	return [
		homeRoute,
		itemsRoute,
		glyphsRoute,
		masteryRoute,
		...listClasses().map(heroClass => classRoute(heroClass.id)),
	];
}
