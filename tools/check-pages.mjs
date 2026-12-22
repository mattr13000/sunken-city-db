// Check local links and media against the case-sensitive GitHub Pages file tree after an Astro build.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('https://mattr13000.github.io/sunken-city-db/');
const files = new Set(readdirSync('dist', { recursive: true }).map(file => file.replaceAll('\\', '/')));
assert(files.has('index.html'), 'Missing home page');
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(readFileSync('dist/version.txt', 'utf8').trim(), version, 'Unexpected site version');
let pages = 0;
const targets = new Set();
for (const file of files) {
	if (!file.endsWith('.html')) continue;
	pages++;
	const page = new URL(file.replace(/index\.html$/, ''), root);
	const html = readFileSync(`dist/${file}`, 'utf8');
	for (const [, path] of html.matchAll(/\s(?:href|src|data-src)="([^"]+)"/g)) {
		const url = new URL(path, page);
		if (url.origin !== root.origin) continue;
		assert(url.pathname.startsWith(root.pathname), `${file} links outside the project: ${path}`);
		const local = decodeURIComponent(url.pathname.slice(root.pathname.length));
		const target = url.pathname.endsWith('/') ? local + 'index.html' : local;
		assert(files.has(target), `${file} links to missing file: ${target}`);
		targets.add(target);
	}
}
console.log(`Checked ${pages} pages and ${targets.size} distinct local targets.`);
