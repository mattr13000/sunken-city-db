// Keep hero tabs, talent requirements and deep links in sync.
const page = document.querySelector('[data-hero-page]');

if (page) initializeHero(page);

function initializeHero(hero) {
	const specTabs = [...hero.querySelectorAll('[data-spec-slug]')];
	const specPanels = [...hero.querySelectorAll('[data-spec-panel]')];
	const abilityRows = [...hero.querySelectorAll('[data-ability-tiles]')];
	const abilityTabs = abilityRows.map(row => [...row.querySelectorAll('button')]);
	const panels = [...hero.querySelectorAll('[data-ability-panel]')];
	const requirements = [...hero.querySelectorAll('[data-needs]')];
	let position = 0;
	let open;

	function select(next, preferred) {
		position = next;
		const tabs = abilityTabs[position];
		const target =
			tabs.find(tab => panelFor(tab) === preferred) ??
			tabs.find(tab => equivalent(panelFor(tab), preferred)) ??
			tabs[0];
		open = panelFor(target);
		updateTabs(specTabs, specTabs[position]);
		abilityTabs.forEach(row => updateTabs(row, row === tabs ? target : null));
		specPanels.forEach((panel, index) => updatePanel(panel, specTabs[index], index === position));
		panels.forEach(panel => updatePanel(panel, panel === open ? target : null, panel === open));
		abilityRows.forEach((row, index) => {
			row.inert = index !== position;
		});
		hero.querySelector('[data-current-spec]').textContent = specPanels[position].querySelector('h2').textContent;
		updateRequirements(requirements, position);
	}

	function restore() {
		const { next, anchoredSpec, anchoredAbility } = readDestination(specTabs, specPanels, panels, abilityTabs);
		select(Math.max(0, next), anchoredAbility);
		if (anchoredSpec >= 0 || anchoredAbility) {
			showTiles(hero, anchoredAbility);
		}
	}

	function chooseSpec(index) {
		if (index === position) return;
		select(index, open);
		pushSpecialization(specTabs[index].dataset.specSlug);
	}

	wireTabs(specTabs, (_, index) => chooseSpec(index));
	abilityTabs.forEach(tabs =>
		wireTabs(tabs, tab => {
			select(position, panelFor(tab));
			updateAbilityHash(open);
		}),
	);
	for (const event of ['popstate', 'hashchange']) window.addEventListener(event, restore);
	restore();
	hero.dataset.ready = '';
}

// Scroll to the tiles together with the panel they opened.
function showTiles(hero, isAbility) {
	const region = isAbility ? hero.querySelector('[data-abilities]') : hero;
	requestAnimationFrame(() => region.scrollIntoView());
}

function panelFor(tab) {
	return document.getElementById(tab.getAttribute('aria-controls'));
}

function equivalent(candidate, previous) {
	if (!previous) return false;
	const { family, replaces } = candidate.dataset;
	return (
		family === previous.dataset.family ||
		replaces === previous.dataset.family ||
		family === previous.dataset.replaces
	);
}

function updateTabs(tabs, selected) {
	tabs.forEach(tab => {
		tab.setAttribute('aria-selected', String(tab === selected));
		tab.tabIndex = tab === selected ? 0 : -1;
	});
}

function updatePanel(panel, tab, selected) {
	panel.inert = !selected;
	panel.setAttribute('role', 'tabpanel');
	if (tab) {
		panel.setAttribute('aria-labelledby', tab.id);
	} else {
		panel.removeAttribute('aria-labelledby');
	}
}

function wireTabs(tabs, choose) {
	tabs[0].parentElement.setAttribute('role', 'tablist');
	tabs.forEach((tab, index) => {
		tab.setAttribute('role', 'tab');
		tab.addEventListener('click', () => choose(tab, index));
		tab.addEventListener('keydown', event => {
			const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
			const next = step
				? (index + step + tabs.length) % tabs.length
				: { Home: 0, End: tabs.length - 1 }[event.key];
			if (next === undefined) return;
			event.preventDefault();
			choose(tabs[next], next);
			tabs[next].focus();
		});
	});
}

function updateRequirements(requirements, position) {
	requirements.forEach(row => {
		const unavailable = row.dataset.not.split(' ').includes(String(position));
		row.classList.toggle('unavailable', unavailable);
		row.querySelector('.requirement').hidden = !unavailable;
	});
}

function readDestination(specTabs, specPanels, panels, abilityTabs) {
	const url = new URL(location.href);
	const requested = specTabs.findIndex(tab => tab.dataset.specSlug === url.searchParams.get('spec'));
	const anchoredSpec = specPanels.findIndex(panel => '#' + panel.id === url.hash);
	const anchoredAbility = panels.find(panel => '#' + panel.id === url.hash);
	let next = anchoredSpec >= 0 ? anchoredSpec : Math.max(0, requested);
	if (anchoredAbility && !abilityTabs[next].some(tab => panelFor(tab) === anchoredAbility)) {
		next = abilityTabs.findIndex(tabs => tabs.some(tab => panelFor(tab) === anchoredAbility));
	}
	return { next, anchoredSpec, anchoredAbility };
}

function pushSpecialization(slug) {
	const url = new URL(location.href);
	url.searchParams.set('spec', slug);
	if (/^#(?:ability|specialization)-/.test(url.hash)) url.hash = '';
	history.pushState(null, '', url);
}

function updateAbilityHash(panel) {
	if (!location.hash.startsWith('#ability-')) return;
	const url = new URL(location.href);
	url.hash = panel.id;
	history.replaceState(history.state, '', url);
}
