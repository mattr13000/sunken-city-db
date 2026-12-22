// Items page: applies the combinable category filter, the text search and the sort to the server-rendered list,
// and keeps them in the page URL so filters can be shared and the sidebar can link to one category.
import { matchesCategories, matchesSearch, readFilterQuery, writeFilterQuery } from '../lib/item-filter.js';

const SORTS = {
	shop: (first, second) => Number(first.dataset.position) - Number(second.dataset.position),
	'cost-up': (first, second) => Number(first.dataset.cost) - Number(second.dataset.cost),
	'cost-down': (first, second) => Number(second.dataset.cost) - Number(first.dataset.cost),
	name: (first, second) => first.dataset.name.localeCompare(second.dataset.name),
};

function readForm(form) {
	const fields = new FormData(form);
	return {
		categories: fields.getAll('categories'),
		mode: fields.get('match'),
		query: fields.get('q') ?? '',
		sort: fields.get('sort'),
	};
}

function fillForm(form, filter) {
	for (const checkbox of form.elements.namedItem('categories')) {
		checkbox.checked = filter.categories.includes(checkbox.value);
	}
	form.elements.namedItem('match').value = filter.mode;
	form.elements.namedItem('q').value = filter.query;
}

function applyFilter(root, rows, filter) {
	let visibleCount = 0;
	for (const row of rows) {
		const isVisible =
			matchesCategories(row.dataset.categories.split(' '), filter.categories, filter.mode) &&
			matchesSearch(row.dataset.search, filter.query);
		row.hidden = !isVisible;
		visibleCount += Number(isVisible);
	}
	const list = root.querySelector('[data-item-list]');
	list.append(...[...rows].sort(SORTS[filter.sort] ?? SORTS.shop));
	root.querySelector('[data-result-count]').textContent = `${visibleCount} of ${rows.length} items`;
	root.querySelector('[data-no-result]').hidden = visibleCount > 0;
}

// A "Built from" or "Used in" link opens its item, clearing the filter first if the item is hidden by it.
function openLinkedItem(form, rows, update) {
	const details = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
	if (!details?.matches('[data-item-list] details')) {
		return;
	}
	if (details.closest('li').hidden) {
		form.reset();
		update();
	}
	details.open = true;
	details.scrollIntoView({ block: 'start' });
}

export function enhanceItemFilter(root) {
	const form = root.querySelector('[data-item-filter]');
	const rows = root.querySelectorAll('[data-item-list] > li');
	if (!form) {
		return;
	}
	const categoryIds = [...form.elements.namedItem('categories')].map(checkbox => checkbox.value);
	const update = () => {
		const filter = readForm(form);
		applyFilter(root, rows, filter);
		const url = `${window.location.pathname}${writeFilterQuery(filter)}${window.location.hash}`;
		window.history.replaceState(null, '', url);
	};
	fillForm(form, readFilterQuery(window.location.search, categoryIds));
	form.addEventListener('input', update);
	form.addEventListener('reset', () => setTimeout(update));
	form.addEventListener('submit', event => event.preventDefault());
	window.addEventListener('hashchange', () => openLinkedItem(form, rows, update));
	update();
	openLinkedItem(form, rows, update);
}
