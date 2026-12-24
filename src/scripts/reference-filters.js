// Apply a reference filter form to its table and keep search links reachable.
import { matchesRow, readReferenceQuery, writeReferenceQuery } from '../lib/reference-filter.js';

export function enhanceReferenceFilters(form) {
	const root = form.closest('[data-filtered-reference]');
	const table = root.querySelector('.reference-table');
	const radios = [...form.querySelectorAll('input[type="radio"]')];
	const groups = groupOptions(form, radios);
	const sections = readSections(table);
	const reset = form.querySelector('button[type="reset"]');
	const announcement = root.querySelector('[data-reference-announcement]');

	function apply() {
		const filters = Object.fromEntries(new FormData(form));
		const position = radios.find(radio => radio.checked && radio.name === 'spec')?.dataset.position;
		const count = filterSections(sections, filters, position);
		table.hidden = count === 0;
		root.querySelector('[data-reference-status]').textContent = count ? '' : 'Nothing matches these filters.';
		reset.disabled = !Object.values(filters).some(Boolean);
		// Only a change made by the user is announced: never keep an outdated count.
		announcement.textContent = '';
		return { filters, count };
	}

	function syncFromAddress() {
		setControls(form, radios, readReferenceQuery(location.search, groups));
		updateAddress(apply().filters);
		revealTarget();
	}

	function applyUserChange() {
		const top = stickyScrollTarget(form, root);
		const { filters, count } = apply();
		updateAddress(filters, rowHidden(hashRow(table)));
		announcement.textContent = count === 1 ? '1 entry shown.' : count + ' entries shown.';
		if (top !== null) {
			window.scrollTo(0, top);
		}
	}

	function revealTarget() {
		const target = hashRow(table);
		if (!target) {
			return;
		}
		if (rowHidden(target)) {
			setControls(form, radios, {});
			updateAddress(apply().filters);
		}
		updateScrollMargin(form, table);
		target.scrollIntoView();
	}

	syncFromAddress();
	new ResizeObserver(() => updateScrollMargin(form, table)).observe(form);
	window.addEventListener('popstate', syncFromAddress);
	window.addEventListener('hashchange', revealTarget);
	bindFilterControls(form, radios, reset, applyUserChange);
}

function bindFilterControls(form, radios, reset, applyUserChange) {
	form.addEventListener('input', applyUserChange);
	form.addEventListener('submit', event => event.preventDefault());
	form.addEventListener('reset', event => {
		event.preventDefault();
		if (document.activeElement === reset) {
			(radios[0] ?? form.elements.namedItem('q')).focus({ preventScroll: true });
		}
		setControls(form, radios, {});
		applyUserChange();
	});
}

function setControls(form, radios, filters) {
	for (const radio of radios) {
		radio.checked = radio.value === (filters[radio.name] ?? '');
	}
	for (const select of form.querySelectorAll('select')) {
		select.value = filters[select.name] ?? '';
	}
	form.elements.namedItem('q').value = filters.q ?? '';
}

function rowHidden(row) {
	return Boolean(row && (row.hidden || row.closest('tbody').hidden));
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

function groupOptions(form, radios) {
	const groups = {};
	for (const { name, value } of radios) {
		(groups[name] ??= []).push(value);
	}
	for (const select of form.querySelectorAll('select')) {
		groups[select.name] = Array.from(select.options, option => option.value);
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
				class: element.dataset.class,
				stat: element.dataset.stats?.split(' '),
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
	let count = 0;
	for (const { body, rows } of sections) {
		for (const { element, match, unusableIn, requirement } of rows) {
			element.hidden = !matchesRow(match, filters, position);
			const unavailable = unusableIn.includes(position);
			element.classList.toggle('unavailable', unavailable);
			if (requirement) {
				requirement.hidden = !unavailable;
			}
		}
		const visible = rows.filter(({ element }) => !element.hidden).length;
		body.hidden = visible === 0;
		count += visible;
	}
	return count;
}

function updateAddress(filters, targetHidden) {
	const address = location.pathname + writeReferenceQuery(filters, location.hash, targetHidden);
	if (address !== location.pathname + location.search + location.hash) {
		history.replaceState(history.state, '', address);
	}
}

function stickyScrollTarget(form, root) {
	const top = root.getBoundingClientRect().top;
	if (getComputedStyle(form).position === 'sticky' && top < 0) {
		return Math.ceil(window.scrollY + top);
	}
	return null;
}

function updateScrollMargin(form, table) {
	const height = getComputedStyle(form).position === 'sticky' ? form.offsetHeight : 0;
	table.style.setProperty('--reference-filter-height', height + 'px');
}
