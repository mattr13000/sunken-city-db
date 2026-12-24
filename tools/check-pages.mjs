// Check links, media, search metadata and the sitemap of the built site, as GitHub Pages serves it (case-sensitive).
// The patterns match the exact markup Astro writes: a change of markup fails here instead of passing unseen.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { descriptionParts, tooltipParts } from '../src/lib/hero-text.js';
import { groupAbilities, specializationAbilities, talentRequirements } from '../src/lib/specializations.js';
import { countComponents, groupShopItems, listCategories, listRecipesUsing } from '../src/lib/shop.js';
import { tooltipToPlainText } from '../src/lib/tooltip.js';

const root = new URL('https://mattr13000.github.io/sunken-city-db/');
const files = new Set(readdirSync('dist', { recursive: true }).map(file => file.replaceAll('\\', '/')));
assert(files.has('index.html'), 'Missing home page');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(readFileSync('dist/version.txt', 'utf8').trim(), version, 'Unexpected site version');

// Google Search Console reads this file to confirm the site owner. It is not a page and must stay online.
const googleVerificationFile = 'googledd12d8b7bd3988b7.html';
assert.equal(
	readFileSync(`dist/${googleVerificationFile}`, 'utf8').trim(),
	`google-site-verification: ${googleVerificationFile}`,
	'Unexpected Google verification file',
);

const mapVersion = JSON.parse(readFileSync('src/data/classes.json', 'utf8')).map.replace('Sunken City ', '');

const findAll = (text, pattern) => Array.from(text.matchAll(pattern), match => match[1]);
const pages = [];
const targets = new Set();
// Page using each title and description, to refuse duplicates.
const owners = new Map();

function checkMetadata(file, address, html) {
	assert.deepEqual(findAll(html, /<link rel="canonical" href="([^"]*)"/g), [address], `${file}: wrong canonical`);
	const icons = findAll(html, /<link rel="icon" type="image\/svg\+xml" href="([^"]*)"/g);
	assert.deepEqual(icons, [`${root.pathname}favicon.svg`], `${file}: wrong site icon`);
	const [title] = findAll(html, /<title>([^<]+)<\/title>/g);
	const [description] = findAll(html, /<meta name="description" content="([^"]+)"/g);
	const [footer] = findAll(html, /<footer[^>]*>([\s\S]*?)<\/footer>/g);
	for (const [label, text] of Object.entries({ title, description })) {
		assert(text, `${file}: missing ${label}`);
		assert(!owners.has(text), `${file}: same ${label} as ${owners.get(text)}`);
		owners.set(text, file);
	}
	assert(description.includes('Warcraft III'), `${file}: the description must name Warcraft III`);
	assert(footer?.split('<', 1)[0].includes('Warcraft III'), `${file}: the footer must name Warcraft III`);
	assert.deepEqual(
		findAll(footer, /<span[^>]*>([^<]*)<\/span>/g),
		[`Map version: ${mapVersion}`, `DB version: v${version}`],
		`${file}: wrong footer versions`,
	);
	const footerLinks = findAll(footer, /<a\b[^>]*\shref="([^"]+)"/g);
	assert.deepEqual(
		footerLinks,
		['https://www.hiveworkshop.com/projects/sunken-city.7/', 'https://github.com/mattr13000/sunken-city-db'],
		`${file}: wrong footer links`,
	);
	const trails = findAll(html, /<script type="application\/ld\+json">([^<]*)</g).map(json =>
		JSON.parse(json).itemListElement.map(crumb => crumb.item),
	);
	assert.deepEqual(trails, address === root.href ? [] : [[root.href, address]], `${file}: wrong breadcrumb`);
}

for (const file of files) {
	if (!file.endsWith('.html') || file === googleVerificationFile) continue;
	const page = new URL(file.replace(/index\.html$/, ''), root);
	const html = readFileSync(`dist/${file}`, 'utf8');
	pages.push(page.href);
	checkMetadata(file, page.href, html);
	for (const path of findAll(html, /\s(?:href|src|data-src)="([^"]+)"/g)) {
		const url = new URL(path, page);
		if (url.origin !== root.origin) continue;
		assert(url.pathname.startsWith(root.pathname), `${file} links outside the project: ${path}`);
		const local = decodeURIComponent(url.pathname.slice(root.pathname.length));
		const target = url.pathname.endsWith('/') ? local + 'index.html' : local;
		assert(files.has(target), `${file} links to missing file: ${target}`);
		targets.add(target);
	}
}

const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
assert(sitemap.trimEnd().endsWith('</urlset>'), 'Incomplete sitemap.xml');
const listed = findAll(sitemap, /<loc>([^<]*)<\/loc>/g);
assert.deepEqual(listed.sort(), pages.sort(), 'The sitemap and the built pages differ');
console.log(`Checked ${pages.length} pages, their metadata, the sitemap and ${targets.size} distinct local targets.`);

const search = JSON.parse(readFileSync('dist/search.json', 'utf8'));
const searchPages = new Map();
for (const entry of search) {
	const url = new URL(entry.href, root);
	assert(url.href.startsWith(root.href), `Search result outside the project: ${entry.href}`);
	const file = url.pathname.slice(root.pathname.length) + 'index.html';
	assert(files.has(file), `Search result links to missing page: ${entry.href}`);
	if (!searchPages.has(file)) {
		searchPages.set(file, new Set(findAll(readFileSync(`dist/${file}`, 'utf8'), /\sid="([^"]+)"/g)));
	}
	if (url.hash) {
		assert(
			searchPages.get(file).has(decodeURIComponent(url.hash.slice(1))),
			`Missing search anchor: ${entry.href}`,
		);
	}
	if (entry.icon) assert(files.has(entry.icon), `Missing search icon: ${entry.icon}`);
}
console.log(`Checked all ${search.length} search destinations and icons.`);

const htmlEntities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
const visibleText = html =>
	html
		.replace(/<br\s*\/?>|<\/(?:p|div|td|th|small|dt|dd|li)>/g, ' ')
		.replace(/<[^>]*>/g, '')
		.replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) => htmlEntities[entity])
		.replace(/\s+/g, ' ')
		.trim();
const mapText = text => tooltipToPlainText(text).replace(/\s+/g, ' ');
const cell = (row, name) => row.match(new RegExp('<td\\b[^>]*class="' + name + '"[^>]*>([\\s\\S]*?)</td>'))?.[1] ?? '';
const entryPart = (row, tag, name) =>
	row.match(new RegExp('<' + tag + '\\b[^>]*class="' + name + '"[^>]*>([\\s\\S]*?)</' + tag + '>'))?.[1] ?? '';
const rowsIn = html => Array.from(html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g));

function checkEntry(table, entry, kind, note = '', requirement = '') {
	const id = kind + '-' + entry.id;
	const row = table.find(([, attributes]) => attributes.includes('id="' + id + '"'))?.[2];
	assert(row, id);
	assert.equal(visibleText(entryPart(row, 'span', 'entry-name')), entry.name, id + ' name');
	const meta = entryPart(row, 'div', 'ability-meta');
	const type = visibleText(meta.match(/<span class="type"[^>]*>([\s\S]*)<\/span>/)?.[1] ?? '');
	const body = visibleText(entryPart(row, 'div', 'effect'));
	const values = visibleText(entryPart(row, 'div', 'values').replaceAll('</span><span', '</span> <span'));
	assert.equal(visibleText(entryPart(meta, 'span', 'key')), entry.hotkey ?? '', id + ' key');
	assert.equal(
		visibleText(meta),
		[entry.hotkey && 'Key ' + entry.hotkey, type].filter(Boolean).join(' · '),
		id + ' metadata',
	);
	assert.equal(row.includes('class="ability-meta"'), Boolean(entry.hotkey || type), id + ' empty metadata line');
	assert.equal(row.includes('class="values"'), values !== '', id + ' empty values line');
	assert.equal([type, body, values].filter(Boolean).join(' '), mapText(entry.tooltip).replace(/^Type:\s*/, ''), id);
	assert.equal(visibleText(row.match(/<small\b[^>]*>([\s\S]*?)<\/small>/)?.[1] ?? ''), note, id + ' note');
	assert.equal(
		visibleText(row.match(/<span class="requirement" hidden[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? ''),
		requirement,
		id + ' requirement',
	);
	assert.match(cell(row, 'entry-icon'), /<img\b|class="icon fallback"/, id + ' icon');
}

function sectionById(html, id) {
	const opening = html.indexOf('<section id="' + id + '"');
	assert.notEqual(opening, -1, id);
	return html.slice(opening, html.indexOf('</section>', opening));
}

function checkAbility(html, ability, replaces) {
	const id = 'ability-' + ability.id;
	const panel = sectionById(html, id);
	const { type, values, paragraphs } = tooltipParts(ability.tooltip);
	const shownType = mapText(type) !== 'N/A' ? mapText(type) : '';
	const meta = entryPart(panel, 'div', 'meta');
	assert.equal(visibleText(panel.match(/<h3[^>]*>(.*?)<\/h3>/)?.[1] ?? ''), ability.name, id);
	assert.match(panel, /<img\b|class="icon fallback"/, id + ' icon');
	assert.equal(
		visibleText(meta.replaceAll('</span><span', '</span> <span')),
		[
			ability.hotkey && 'Key ' + ability.hotkey,
			ability.hotkey ? shownType : 'Passive',
			ability.mana != null && 'Mana ' + ability.mana,
			ability.cooldown != null && 'Cooldown ' + ability.cooldown + 's',
			replaces && 'Replaces ' + replaces,
		]
			.filter(Boolean)
			.join(' '),
		id + ' metadata',
	);
	assert.equal(visibleText(entryPart(panel, 'div', 'ability-text')), paragraphs.map(mapText).join(' '), id + ' text');
	assert.equal(visibleText(entryPart(panel, 'ul', 'ability-values')), values.map(mapText).join(' '), id + ' values');
}

function checkHeroHeader(html, hero) {
	const header = html.match(/<header\b[^>]*data-hero-header[^>]*>([\s\S]*?)<\/header>/)?.[1];
	assert(header, hero.id + ' header');
	assert.doesNotMatch(visibleText(header), /\b(?:null|undefined)\b/, hero.id + ' header stats');
	const parts = descriptionParts(
		hero.description,
		hero.specializations.map(spec => spec.name),
	);
	const offBuilds = visibleText(header.match(/<p class="off-builds"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
	const expected = parts.offBuilds.map(mapText);
	assert.equal(offBuilds, expected.length ? ['Off-builds', ...expected].join(' ') : '', hero.id + ' off-builds');
	const stats = entryPart(header, 'dl', 'stat-table');
	const pairs = [...stats.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)];
	const { strength, agility, intelligence, health, mana, attackCooldown, range } = hero.stats;
	const statValue = value => String(value ?? '\u2013');
	const withGrowth = (value, growth) => statValue(value) + (growth == null ? '' : ' +' + growth);
	assert.deepEqual(
		pairs.map(([, label, value]) => [visibleText(label).replace(/ \u2605$/, ''), visibleText(value)]),
		[
			['Strength', withGrowth(strength, hero.stats.strengthPerLevel)],
			['Health', statValue(health)],
			['Agility', withGrowth(agility, hero.stats.agilityPerLevel)],
			['Mana', statValue(mana)],
			['Intelligence', withGrowth(intelligence, hero.stats.intelligencePerLevel)],
			['Attack cooldown', statValue(attackCooldown == null ? null : attackCooldown + 's')],
			['Attack type', statValue(parts.attackType.replace(/\s*\(.*/, '') || null)],
			['Range', statValue(range)],
			['Armor type', statValue(parts.armorType || null)],
			['Armor', statValue(hero.stats.armor ?? parts.armor)],
		],
		hero.id + ' stats',
	);
	assert.ok(visibleText(stats).includes(hero.attribute + ' \u2605'), hero.id + ' primary attribute');
}

const { classes } = JSON.parse(readFileSync('src/data/classes.json', 'utf8'));
for (const hero of classes) {
	const html = readFileSync('dist/classes/' + hero.id + '/index.html', 'utf8');
	const tables = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];
	assert.equal(tables.length, 1, hero.id + ': expected one table');
	const table = tables[0][1];
	const rows = rowsIn(table);
	const anchors = findAll(html, /\sid="([^"]+)"/g);
	assert.equal(new Set(anchors).size, anchors.length, hero.id + ' duplicate ids');
	const groups = findAll(table, /<tbody\b[^>]*\sdata-section="([^"]+)"/g);
	assert.deepEqual(groups, ['talents']);
	assert.deepEqual(
		findAll(table, /<tr\b[^>]* id="(talent-[^"]+)"/g),
		hero.talents.map(talent => 'talent-' + talent.id),
		hero.id + ' talent order',
	);
	assert.doesNotMatch(table, /Page [12]/, hero.id + ' talent page labels');
	assert.equal(findAll(table, /<th scope="col"[^>]*>([^<]*)/g).join('|'), '|Name|Effect');
	const groupsBySpec = groupAbilities(hero);
	const abilityLists = specializationAbilities(hero, groupsBySpec);
	const controls = [...html.matchAll(/<div class="hero-tiles" data-ability-tiles[^>]*>([\s\S]*?)<\/div>/g)];
	assert.deepEqual(
		controls.map(([, row]) => findAll(row, /aria-controls="ability-([^"]+)"/g)),
		abilityLists.map(list => list.map(({ ability }) => ability.id)),
		hero.id + ' ability tiles',
	);
	const entries = [...new Map(abilityLists.flat().map(entry => [entry.ability.id, entry])).values()];
	assert.equal(entries.length, hero.abilities.length, hero.id + ' all abilities are available');
	for (const { ability, replaces } of entries) checkAbility(html, ability, replaces);
	for (const { talent, needsAny, unusableIn } of talentRequirements(hero)) {
		checkEntry(rows, talent, 'talent', '', unusableIn.length ? 'Needs ' + needsAny.join(' or ') : '');
	}
	for (const [position, spec] of hero.specializations.entries()) {
		const panel = sectionById(html, 'specialization-' + (position + 1));
		assert.equal(visibleText(panel.match(/<h2[^>]*>(.*?)<\/h2>/)?.[1] ?? ''), spec.name);
		const fields = findAll(panel, /<dd[^>]*>([\s\S]*?)<\/dd>/g).map(visibleText);
		assert.deepEqual(fields, [...spec.mastery, ...spec.effects].map(mapText), hero.id + ' Mastery and effects');
	}
	checkHeroHeader(html, hero);
}
console.log(
	'Checked table groups, anchors, tooltip text, notes, Mastery and header stats for all ' +
		classes.length +
		' heroes.',
);

const glyphHtml = readFileSync('dist/glyphs/index.html', 'utf8');
const glyphTables = [...glyphHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];
assert.equal(glyphTables.length, 1, 'Expected one glyph table');
const glyphTable = glyphTables[0][1];
const { glyphs } = JSON.parse(readFileSync('src/data/glyphs.json', 'utf8'));
const GLYPH_COUNT = 32;
assert.equal(glyphs.length, GLYPH_COUNT);
assert.deepEqual(findAll(glyphTable, /<tr\b[^>]*\sid="([^"]+)"/g).sort(), glyphs.map(glyph => glyph.id).sort());
const glyphGroups = [...glyphTable.matchAll(/<tbody\b[^>]*data-section="([^"]+)"[^>]*>([\s\S]*?)<\/tbody>/g)];
assert.deepEqual(
	glyphGroups.map(([, type]) => type),
	['offensive', 'defensive', 'support', 'utility'],
);
for (const [, type, body] of glyphGroups) {
	const entries = glyphs.filter(glyph => glyph.type.toLowerCase() === type);
	const rows = rowsIn(body);
	assert.equal(rows.length, entries.length + 1, type + ' glyph count');
	for (const glyph of entries) {
		const row = rows.find(([, attributes]) => attributes.includes('id="' + glyph.id + '"'))?.[2];
		assert(row, glyph.id + ' missing from ' + type);
		assert.equal(visibleText(entryPart(row, 'div', 'effect')), mapText(glyph.tooltip), glyph.id);
		assert.equal(visibleText(row.match(/<span class="entry-name"[^>]*>([^<]*)<\/span>/)?.[1] ?? ''), glyph.name);
		assert.match(cell(row, 'entry-icon'), /<img\b|class="icon fallback"/, glyph.id + ' icon');
	}
}
console.log('Checked one glyph table, all 32 anchors, names, icons, types and map effects.');

const dropsHtml = readFileSync('dist/drops/index.html', 'utf8');
const dropsTables = [...dropsHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];
assert.equal(dropsTables.length, 1, 'Expected one drops table');
const dropGroups = [...dropsTables[0][1].matchAll(/<tbody\b[^>]*data-section="([^"]+)"[^>]*>([\s\S]*?)<\/tbody>/g)];
assert.deepEqual(
	dropGroups.map(([, group]) => group),
	['legendary', 'unique', 'quest', 'class', 'epic'],
);
const { items: drops } = JSON.parse(readFileSync('src/data/drops.json', 'utf8'));
const { classes: dropClasses } = JSON.parse(readFileSync('src/data/classes.json', 'utf8'));
const DROP_COUNT = 296;
assert.equal(drops.length, DROP_COUNT);
for (const [, group, body] of dropGroups) {
	const entries = drops.filter(drop => drop.group === group);
	const [heading, ...rows] = rowsIn(body);
	assert(visibleText(heading[2]).includes(entries.length + ' items'), group + ' heading count');
	assert.equal(rows.length, entries.length, group + ' row count');
	for (const [index, drop] of entries.entries()) {
		const [, attributes, row] = rows[index];
		assert(attributes.includes('id="item-' + drop.id + '"'), drop.id + ' anchor');
		assert.equal(visibleText(entryPart(row, 'span', 'entry-name')), drop.name, drop.id + ' name');
		assert.equal(visibleText(entryPart(row, 'div', 'effect')), mapText(drop.tooltip), drop.id + ' effect');
		assert.match(cell(row, 'entry-icon'), /<img\b/, drop.id + ' icon');
		const note = dropClasses.find(heroClass => heroClass.id === drop.classId)?.name ?? drop.source ?? '';
		assert.equal(visibleText(row.match(/<small\b[^>]*>([^<]*)<\/small>/)?.[1] ?? ''), note, drop.id + ' source');
		if (group === 'quest') {
			assert.equal(visibleText(entryPart(row, 'span', 'type')).toLowerCase(), drop.rarity, drop.id + ' rarity');
		}
	}
}
assert(dropsTables[0][1].includes('Each player must own Pot of Greed to add their own class'));
assert(dropsTables[0][1].includes('Random drops from creatures, bosses and chests'));
console.log('Checked one drops table, all 296 anchors, names, icons, effects and source notes.');

const shopHtml = readFileSync('dist/items/index.html', 'utf8');
const shopTables = [...shopHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];
assert.equal(shopTables.length, 1, 'Expected one shop table');
const shopGroups = [...shopTables[0][1].matchAll(/<tbody\b[^>]*data-section="([^"]+)"[^>]*>([\s\S]*?)<\/tbody>/g)];
const expectedGroups = groupShopItems();
const shopCategories = new Map(listCategories().map(({ id, name }) => [id, name]));
assert.deepEqual(
	shopGroups.map(([, type]) => type),
	expectedGroups.map(({ type }) => type),
);
for (const [index, [, type, body]] of shopGroups.entries()) {
	const { label, items } = expectedGroups[index];
	const [heading, ...rows] = rowsIn(body);
	assert.equal(visibleText(heading[2]), `${label} ${items.length} items`);
	assert.equal(rows.length, items.length, type);
	for (const [position, shopItem] of items.entries()) {
		const [, attributes, row] = rows[position];
		assert(attributes.includes(`id="item-${shopItem.id}"`), shopItem.id);
		assert.match(cell(row, 'entry-icon'), /<img\b/, shopItem.id);
		assert.equal(visibleText(entryPart(row, 'span', 'entry-name')), shopItem.name);
		assert.equal(visibleText(entryPart(row, 'div', 'price')), `${shopItem.cost} g`);
		assert.equal(visibleText(entryPart(row, 'div', 'effect')), mapText(shopItem.tooltip), shopItem.id);
		assert.equal(
			visibleText(entryPart(row, 'div', 'shop-categories')),
			shopItem.categories.map(id => shopCategories.get(id)).join(' · '),
		);
		if (type === 'relic') {
			assert.equal(visibleText(entryPart(row, 'span', 'type')), shopItem.kind);
		}
		const components = countComponents(shopItem);
		const recipes = listRecipesUsing(shopItem.id);
		assert.deepEqual(
			findAll(row, /href="#item-([^"]+)"/g),
			[...components.map(component => component.shopItem.id), ...recipes.map(recipe => recipe.id)],
			shopItem.id,
		);
		const recipeLines = [...row.matchAll(/<p class="recipe"[^>]*>([\s\S]*?)<\/p>/g)].map(([, line]) =>
			visibleText(line),
		);
		assert.deepEqual(
			recipeLines,
			[
				components.length &&
					'Built from ' +
						components
							.map(({ shopItem: component, count }) => (count > 1 ? `${count} × ` : '') + component.name)
							.join(' + '),
				recipes.length && 'Used in ' + recipes.map(recipe => recipe.name).join(', '),
			].filter(Boolean),
			shopItem.id,
		);
	}
}
console.log('Checked one shop table, all 169 rows and their effect, price, category and recipe details.');
