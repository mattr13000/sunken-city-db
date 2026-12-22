// Publish all public pages as absolute URLs for search engines.
import { listRoutes } from '../lib/routes.js';

export function GET({ site }) {
	const base = new URL(import.meta.env.BASE_URL, site);
	const entries = listRoutes().map(route => {
		const url = new URL(route, base).href.replaceAll('&', '&amp;');
		return `  <url><loc>${url}</loc></url>`;
	});
	const xml = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...entries,
		'</urlset>',
		'',
	].join('\n');
	return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
