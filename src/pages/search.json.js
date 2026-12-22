// Writes the static name index without tooltip bodies.
import { listClasses } from '../lib/classes.js';
import { iconUrl } from '../lib/icons.js';
import { buildSearchIndex } from '../lib/search.js';
import { listGlyphs, listShopItems } from '../lib/shop.js';

export function GET() {
	const entries = buildSearchIndex(listClasses(), listShopItems(), listGlyphs(), icon => iconUrl(icon, ''));
	return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json' } });
}
