// Check the search metadata for every HTML page.
import { describe, expect, it } from 'vitest';

import { listClasses, mapVersion } from '../src/lib/classes.js';
import { classRoute, listRoutes } from '../src/lib/routes.js';
import { breadcrumbJson, classSeo, glyphsSeo, homeSeo, itemsSeo, masterySeo } from '../src/lib/seo.js';
import { listGlyphs, listShopItems } from '../src/lib/shop.js';

const schemaItemKey = 'item';
const home = new URL('https://example.com/sunken-city-db/');
const PAGE_COUNT = 25;
const MAX_TITLE_LENGTH = 60;
const MAX_DESCRIPTION_LENGTH = 160;

describe('page metadata', () => {
	it('reads a version number from the map name', () => {
		expect(mapVersion).toMatch(/^v\d/);
	});

	it('uses the approved titles and builds the home description from the data', () => {
		const counts = `${listGlyphs().length} glyphs and ${listShopItems().length} items`;
		expect(homeSeo).toEqual({
			title: 'Sunken City Warcraft 3 – Classes, Talents, Items & Glyphs',
			description:
				`Explore all ${listClasses().length} classes, talents, specializations, ${counts} ` +
				`from Sunken City, the Warcraft III custom map. Updated for ${mapVersion}.`,
		});
		expect(itemsSeo.title).toBe('Sunken City Items & Recipes – Warcraft 3');
		expect(glyphsSeo.title).toBe('Sunken City Glyphs & Effects – Warcraft 3');
		expect(masterySeo.title).toBe('Sunken City Mastery by Specialization – Warcraft 3');
	});

	it('names each class and includes all of its specializations', () => {
		for (const heroClass of listClasses()) {
			const { title, description } = classSeo(heroClass);
			expect(title).toBe(`${heroClass.name} Talents & Abilities – Sunken City Warcraft 3`);
			for (const specialization of heroClass.specializations) {
				expect(description).toContain(specialization.name);
			}
		}
	});

	it('gives the 25 known pages unique titles and descriptions within the limits', () => {
		const pages = [homeSeo, itemsSeo, glyphsSeo, masterySeo, ...listClasses().map(classSeo)];
		expect(pages).toHaveLength(PAGE_COUNT);
		expect(new Set(pages.map(page => page.title)).size).toBe(pages.length);
		expect(new Set(pages.map(page => page.description)).size).toBe(pages.length);
		for (const { title, description } of pages) {
			expect(title.length, title).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
			expect(description.length, title).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
			expect(description).toContain('Warcraft III');
		}
	});
});

describe('public routes and breadcrumbs', () => {
	it('includes each public route once', () => {
		const routes = listRoutes();
		expect(routes).toHaveLength(PAGE_COUNT);
		expect(new Set(routes).size).toBe(routes.length);
		expect(routes).toEqual([
			'',
			'items/',
			'glyphs/',
			'mastery/',
			...listClasses().map(hero => classRoute(hero.id)),
		]);
	});

	it('omits home breadcrumbs and safely serializes a direct home-to-page trail', () => {
		expect(breadcrumbJson(home, home)).toBeUndefined();
		const canonical = new URL('items/', home);
		const name = '<Items & Recipes>';
		const json = breadcrumbJson(home, canonical, name);
		expect(json).not.toContain('<');
		expect(JSON.parse(json)).toEqual({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Sunken City DB', [schemaItemKey]: home.href },
				{ '@type': 'ListItem', position: 2, name, [schemaItemKey]: canonical.href },
			],
		});
	});
});
