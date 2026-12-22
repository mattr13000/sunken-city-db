// Apply a reference filter form to its table and keep search links reachable.
import { matchesRow, readReferenceQuery, writeReferenceQuery } from '../lib/reference-filter.js';

export function enhanceReferenceFilters(form) {
	const root = form.closest('[data-filtered-reference]');
	const table = root.querySelector('.reference-table');
	const status = root.querySelector('[data-reference-status]');
	const radios = [...form.querySelectorAll('input[type="radio"]')];
	const sections = readSections(table);

	function apply() {
		const filters = Object.fromEntries(new FormData(form));
		const position = radios.find(radio => radio.checked && radio.name === 'spec')?.dataset.position;
		filterSections(sections, filters, position);
		table.hidden = sections.every(({ body }) => body.hidden);
		status.textContent = table.hidden ? 'Nothing matches these filters.' : '';
		form.querySelector('button[type="reset"]').disabled = !Object.values(filters).some(Boolean);
		updateAddress(filters);
	}

	function updateScrollMargin() {
		const height = getComputedStyle(form).position === 'sticky' ? form.offsetHeight : 0;
		table.style.setProperty('--reference-filter-height', height + 'px');
	}

	function revealTarget() {
		const target = hashRow(table);
		if (!target) {
			return;
		}
		if (target.hidden || target.closest('tbody').hidden) {
			setControls({});
			apply();
		}
		updateScrollMargin();
		target.scrollIntoView();
	}

	function setControls(filters) {
		for (const radio of radios) {
			radio.checked = radio.value === (filters[radio.name] ?? '');
		}
		form.elements.namedItem('q').value = filters.q ?? '';
	}

	setControls(readReferenceQuery(location.search, radioOptions(radios)));
	apply();
	revealTarget();
	new ResizeObserver(updateScrollMargin).observe(form);
	window.addEventListener('hashchange', revealTarget);
	form.addEventListener('input', apply);
	form.addEventListener('submit', event => event.preventDefault());
	form.addEventListener('reset', event => {
		event.preventDefault();
		setControls({});
		apply();
	});
}

function hashRow(table) {
	try {
		const id = decodeURIComponent(location.hash.slice(1));
		return [...table.querySelectorAll('tr[id]')].find(row => row.id === id);
	} catch {
		// An invalid escape in the fragment cannot identify a row.
		return undefined;
	}
}

function radioOptions(radios) {
	const groups = {};
	for (const { name, value } of radios) {
		(groups[name] ??= []).push(value);
	}
	return groups;
}

function readSections(table) {
	return [...table.tBodies].map(body => ({
		body,
		rows: [...body.querySelectorAll('tr:not(.group)')].map(element => ({
			element,
			match: {
				show: element.dataset.section,
				type: element.dataset.section,
				spec: element.dataset.in?.split(' '),
				text:
					element.querySelector('.entry-name').textContent + ' ' + element.querySelector('.effect').innerText,
			},
			unusableIn: element.dataset.not?.split(' ') ?? [],
			requirement: element.querySelector('.requirement'),
		})),
	}));
}

function filterSections(sections, filters, position) {
	for (const { body, rows } of sections) {
		for (const { element, match, unusableIn, requirement } of rows) {
			element.hidden = !matchesRow(match, filters, position);
			const unavailable = unusableIn.includes(position);
			element.classList.toggle('unavailable', unavailable);
			if (requirement) {
				requirement.hidden = !unavailable;
			}
		}
		body.hidden = !rows.some(({ element }) => !element.hidden);
	}
}

function updateAddress(filters) {
	const address = location.pathname + writeReferenceQuery(filters, location.hash);
	if (address !== location.pathname + location.search + location.hash) {
		history.replaceState(history.state, '', address);
	}
}
