// Check local links, media and search metadata in the case-sensitive GitHub Pages build.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { decodeHTML, decodeHTMLAttribute, decodeXML } from 'entities';

const root = new URL('https://mattr13000.github.io/sunken-city-db/');
const files = new Set(readdirSync('dist', { recursive: true }).map(file => file.replaceAll('\\', '/')));
const nonIndexable = new Set(['404.html']);
const indexable = new Set();
const titles = new Map();
const descriptions = new Map();
const targets = new Set();
const schemaItemKey = 'item';
const mapName = /\bWarcraft III\b/;

assert(files.has('index.html'), 'Missing home page');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(readFileSync('dist/version.txt', 'utf8').trim(), version, 'Unexpected site version');

for (const file of files) {
	if (!file.endsWith('.html')) continue;
	const page = new URL(file.replace(/index\.html$/, ''), root);
	const html = readFileSync(`dist/${file}`, 'utf8');
	if (!nonIndexable.has(file)) {
		checkMetadata(file, page, html);
		indexable.add(page.href);
	}
	for (const [, path] of html.matchAll(/\s(?:href|src|data-src)="([^"]+)"/g)) {
		const url = new URL(decodeHTMLAttribute(path), page);
		if (url.origin !== root.origin) continue;
		assert(url.pathname.startsWith(root.pathname), `${file} links outside the project: ${path}`);
		const local = decodeURIComponent(url.pathname.slice(root.pathname.length));
		const target = url.pathname.endsWith('/') ? local + 'index.html' : local;
		assert(files.has(target), `${file} links to missing file: ${target}`);
		targets.add(target);
	}
}

checkSitemap();
console.log(`Checked ${indexable.size} indexable pages, their sitemap and ${targets.size} distinct local targets.`);

function attributes(tag) {
	const entries = tag.matchAll(/\s([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g);
	return Object.fromEntries(
		Array.from(entries, ([, name, double, single, bare]) => [
			name.toLowerCase(),
			decodeHTMLAttribute(double ?? single ?? bare),
		]),
	);
}

function checkMetadata(file, page, html) {
	const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
	const links = Array.from(head.matchAll(/<link\b[^>]*>/gi), ([tag]) => attributes(tag));
	const canonical = links.filter(link => link.rel?.toLowerCase().split(/\s+/).includes('canonical'));
	assert.equal(canonical.length, 1, `${file} must have exactly one canonical link`);
	assert.equal(canonical[0].href, page.href, `${file} has a wrong canonical URL`);

	const meta = Array.from(head.matchAll(/<meta\b[^>]*>/gi), ([tag]) => attributes(tag));
	const description = meta.find(tag => tag.name?.toLowerCase() === 'description')?.content?.trim();
	const title = decodeHTML(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
	checkUnique(file, 'title', title, titles);
	checkUnique(file, 'description', description, descriptions);
	assert(mapName.test(description), `${file} description must name Warcraft III`);
	const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/i)?.[1] ?? '';
	assert(mapName.test(decodeHTML(footer.replace(/<[^>]*>/g, ''))), `${file} footer must name Warcraft III`);
	checkBreadcrumbs(file, page, head);
}

function checkUnique(file, label, value, seen) {
	assert(value, `${file} is missing its ${label}`);
	assert(!seen.has(value), `${file} has a duplicate ${label} also used by ${seen.get(value)}`);
	seen.set(value, file);
}

function checkBreadcrumbs(file, page, head) {
	const scripts = Array.from(head.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi));
	const breadcrumbs = scripts
		.filter(([, tag]) => attributes(tag).type === 'application/ld+json')
		.map(([, , json]) => JSON.parse(json))
		.filter(data => data['@type'] === 'BreadcrumbList');
	const expectedUrls = page.href === root.href ? [] : [root.href, page.href];
	assert.equal(breadcrumbs.length, expectedUrls.length ? 1 : 0, `${file} has the wrong number of breadcrumb lists`);
	if (!expectedUrls.length) return;
	const [breadcrumb] = breadcrumbs;
	assert.equal(breadcrumb['@context'], 'https://schema.org', `${file} has a wrong breadcrumb context`);
	const items = breadcrumb.itemListElement;
	assert.equal(items?.length, expectedUrls.length, `${file} must have a home and page breadcrumb`);
	for (const [index, crumb] of items.entries()) {
		assert.equal(crumb['@type'], 'ListItem', `${file} has a wrong breadcrumb item type`);
		assert.equal(crumb.position, index + 1, `${file} has a wrong breadcrumb position`);
		assert(typeof crumb.name === 'string' && crumb.name.trim(), `${file} is missing a breadcrumb name`);
		assert.equal(crumb[schemaItemKey], expectedUrls[index], `${file} has a wrong breadcrumb URL`);
	}
}

function checkSitemap() {
	assert(files.has('sitemap.xml'), 'Missing sitemap.xml');
	const xml = readFileSync('dist/sitemap.xml', 'utf8');
	const entryPattern = /<url>\s*<loc>([^<]+)<\/loc>\s*<\/url>/g;
	const structure = xml.replace(entryPattern, '').replace(/\s+/g, ' ').trim();
	const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
	const urlset = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"> </urlset>';
	assert.equal(structure, `${declaration} ${urlset}`, 'Malformed sitemap.xml');
	const sitemap = new Set();
	for (const [, location] of xml.matchAll(entryPattern)) {
		const url = decodeXML(location);
		assert(!sitemap.has(url), `Duplicate sitemap URL: ${url}`);
		assert(indexable.has(url), `Sitemap URL is not a built indexable page: ${url}`);
		sitemap.add(url);
	}
	for (const url of indexable) {
		assert(sitemap.has(url), `Built page is missing from the sitemap: ${url}`);
	}
}
