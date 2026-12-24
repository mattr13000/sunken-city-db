// Combinable item filters, as in the in-game shop: an item matches when it holds every selected category
// ("all", the game's default) or at least one of them ("any"). Also reads and writes the filter in the page URL.

const TYPES = new Set(['relic', 'epic', 'rare', 'uncommon', 'other']);

export const MATCH_ALL = 'all';
export const MATCH_ANY = 'any';

export function matchesCategories(itemCategories, selectedCategories, mode = MATCH_ALL) {
	if (selectedCategories.length === 0) {
		return true;
	}
	const holds = categoryId => itemCategories.includes(categoryId);
	return mode === MATCH_ANY ? selectedCategories.some(holds) : selectedCategories.every(holds);
}

export function normalizeSearch(text) {
	return String(text ?? '')
		.trim()
		.toLowerCase();
}

export function matchesSearch(searchableText, query) {
	const needle = normalizeSearch(query);
	return needle === '' || normalizeSearch(searchableText).includes(needle);
}

// "?categories=armor,health&match=any&q=ring" -> { categories: ['armor', 'health'], mode: 'any', query: 'ring' }.
// Unknown category ids are dropped.
export function readFilterQuery(search, knownCategoryIds) {
	const params = new URLSearchParams(search);
	const type = params.get('type');
	const known = new Set(knownCategoryIds);
	const categories = (params.get('categories') ?? '').split(',').filter(categoryId => known.has(categoryId));
	return {
		categories: [...new Set(categories)],
		mode: params.get('match') === MATCH_ANY ? MATCH_ANY : MATCH_ALL,
		...(TYPES.has(type) && { type }),
		query: params.get('q') ?? '',
	};
}

export function writeFilterQuery({ categories, mode, query, type }) {
	const params = new URLSearchParams();
	if (categories.length > 0) {
		params.set('categories', categories.join(','));
	}
	if (mode === MATCH_ANY) {
		params.set('match', MATCH_ANY);
	}
	if (TYPES.has(type)) {
		params.set('type', type);
	}
	if (query) {
		params.set('q', query);
	}
	const text = params.toString().replaceAll('%2C', ',');
	return text ? `?${text}` : '';
}
