// Public pages listed in the sitemap, relative to the project base. tools/check-pages.mjs compares them to the build.
import { listClasses } from './classes.js';

export function listRoutes() {
	return [
		'',
		'items/',
		'glyphs/',
		'drops/',
		'mastery/',
		...listClasses().map(heroClass => `classes/${heroClass.id}/`),
	];
}
