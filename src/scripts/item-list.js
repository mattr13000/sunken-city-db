// Items page: applies the combinable category filter, the text search and the sort to the server-rendered table,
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
		type: fields.get('type'),
	};
}

function fillForm(form, filter) {
	for (const checkbox of form.elements.namedItem('categories')) {
		checkbox.checked = filter.categories.includes(checkbox.value);
	}
	form.elements.namedItem('match').value = filter.mode;
	form.elements.namedItem('q').value = filter.query;
	form.elements.namedItem('type').value = filter.type ?? '';
}

function applyFilter(root, sections, filter) {
	let visibleCount = 0;
	let total = 0;
	for (const { body, rows } of sections) {
		let sectionCount = 0;
		for (const row of rows) {
			const isVisible =
				(!filter.type || row.dataset.section === filter.type) &&
				matchesCategories(row.dataset.categories.split(' '), filter.categories, filter.mode) &&
				matchesSearch(row.dataset.search, filter.query);
			row.hidden = !isVisible;
			sectionCount += Number(isVisible);
		}
		body.hidden = sectionCount === 0;
		visibleCount += sectionCount;
		total += rows.length;
	}
	root.querySelector('[data-result-count]').textContent = `${visibleCount} of ${total} items`;
	root.querySelector('[data-no-result]').hidden = visibleCount > 0;
	root.querySelector('[data-item-list] table').hidden = visibleCount === 0;
}

// Reveal a linked row before scrolling, including when its section was filtered out.
function revealLinkedItem(root, form, update) {
	const row = root.getElementById(window.location.hash.slice(1));
	if (!row?.matches('[data-item-list] tr[data-position]')) {
		return;
	}
	if (row.hidden) {
		form.reset();
		update();
	}
	row.scrollIntoView({ block: 'start' });
}

export function enhanceItemFilter(root) {
	const form = root.querySelector('[data-item-filter]');
	if (!form) {
		return;
	}
	const sections = [...root.querySelectorAll('[data-item-list] tbody')].map(body => ({
		body,
		rows: [...body.querySelectorAll('tr[data-position]')],
	}));
	const categoryIds = [...form.elements.namedItem('categories')].map(checkbox => checkbox.value);
	let activeSort = 'shop';
	const update = () => {
		const filter = readForm(form);
		if (filter.sort !== activeSort) {
			for (const { body, rows } of sections) {
				body.append(...[...rows].sort(SORTS[filter.sort]));
			}
			activeSort = filter.sort;
		}
		applyFilter(root, sections, filter);
		const url = `${window.location.pathname}${writeFilterQuery(filter)}${window.location.hash}`;
		window.history.replaceState(null, '', url);
	};
	const reveal = () => revealLinkedItem(root, form, update);
	fillForm(form, readFilterQuery(window.location.search, categoryIds));
	form.addEventListener('input', update);
	form.addEventListener('reset', () => setTimeout(update));
	form.addEventListener('submit', event => event.preventDefault());
	window.addEventListener('hashchange', reveal);
	root.addEventListener('click', event => {
		const link = event.target.closest('[data-item-list] a');
		if (link && link.hash === window.location.hash) {
			reveal();
		}
	});
	update();
	reveal();
}
