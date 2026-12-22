// Check links, media, search metadata and the sitemap of the built site, as GitHub Pages serves it (case-sensitive).
// The patterns match the exact markup Astro writes: a change of markup fails here instead of passing unseen.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('https://mattr13000.github.io/sunken-city-db/');
const files = new Set(readdirSync('dist', { recursive: true }).map(file => file.replaceAll('\\', '/')));
assert(files.has('index.html'), 'Missing home page');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(readFileSync('dist/version.txt', 'utf8').trim(), version, 'Unexpected site version');

const findAll = (text, pattern) => Array.from(text.matchAll(pattern), match => match[1]);
const pages = [];
const targets = new Set();
// Page using each title and description, to refuse duplicates.
const owners = new Map();

function checkMetadata(file, address, html) {
	assert.deepEqual(findAll(html, /<link rel="canonical" href="([^"]*)"/g), [address], `${file}: wrong canonical`);
	const [title] = findAll(html, /<title>([^<]+)<\/title>/g);
	const [description] = findAll(html, /<meta name="description" content="([^"]+)"/g);
	const [footer] = findAll(html, /<footer[^>]*>([^<]*)/g);
	for (const [label, text] of Object.entries({ title, description })) {
		assert(text, `${file}: missing ${label}`);
		assert(!owners.has(text), `${file}: same ${label} as ${owners.get(text)}`);
		owners.set(text, file);
	}
	assert(description.includes('Warcraft III'), `${file}: the description must name Warcraft III`);
	assert(footer?.includes('Warcraft III'), `${file}: the footer must name Warcraft III`);
	const trails = findAll(html, /<script type="application\/ld\+json">([^<]*)</g).map(json =>
		JSON.parse(json).itemListElement.map(crumb => crumb.item),
	);
	assert.deepEqual(trails, address === root.href ? [] : [[root.href, address]], `${file}: wrong breadcrumb`);
}

for (const file of files) {
	if (!file.endsWith('.html')) continue;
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

const { classes } = JSON.parse(readFileSync('src/data/classes.json', 'utf8'));
for (const hero of classes) {
	const html = readFileSync('dist/classes/' + hero.id + '/index.html', 'utf8');
	const tables = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];
	assert.equal(tables.length, 1, hero.id + ': expected one table');
	const rows = findAll(tables[0][1], /<tr\b[^>]*\sid="([^"]+)"/g);
	const expected = [
		...hero.abilities.map(ability => 'ability-' + ability.id),
		...hero.talents.map(talent => 'talent-' + talent.id),
		...hero.specializations.map((_, position) => 'specialization-' + (position + 1)),
	];
	assert.deepEqual(rows.sort(), expected.sort(), hero.id + ': wrong table anchors');
	const groups = findAll(tables[0][1], /<tbody\b[^>]*\sdata-section="([^"]+)"/g);
	assert.deepEqual(groups, ['abilities', ...hero.specializations.map(() => 'specs'), 'talents', 'talents']);
}
console.log('Checked table groups and row anchors for all ' + classes.length + ' heroes.');
