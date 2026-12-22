// Progressive enhancement shared by every page. Without scripts every panel stays visible; html.js (set in the head)
// lets the CSS show one tab panel and one board detail at a time, and these handlers switch them.

function activate(elements, chosen, attribute) {
	for (const element of elements) {
		element.setAttribute(attribute, String(element === chosen));
		document
			.getElementById(element.getAttribute('aria-controls'))
			?.classList.toggle('is-active', element === chosen);
	}
}

export function enhanceMenu(root) {
	const button = root.querySelector('[data-menu]');
	const sidebar = button && root.getElementById(button.getAttribute('aria-controls'));
	if (!sidebar) {
		return;
	}
	button.addEventListener('click', () => {
		const isOpen = sidebar.classList.toggle('is-open');
		button.setAttribute('aria-expanded', String(isOpen));
	});
}

export function enhanceTabs(root) {
	for (const tablist of root.querySelectorAll('[role="tablist"]')) {
		const tabs = [...tablist.querySelectorAll('[role="tab"]')];
		tablist.addEventListener('click', event => {
			const tab = event.target.closest('[role="tab"]');
			if (tab) {
				activate(tabs, tab, 'aria-selected');
			}
		});
	}
}

// Opens the tab panels holding an element, so a board detail reached by a link is visible.
function revealTabsAround(element) {
	for (
		let panel = element.closest('[data-tab-panel]');
		panel;
		panel = panel.parentElement.closest('[data-tab-panel]')
	) {
		const tab = document.querySelector(`[role="tab"][aria-controls="${panel.id}"]`);
		const tabs = tab ? [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')] : [];
		if (tab) {
			activate(tabs, tab, 'aria-selected');
		}
	}
}

function pickFromHash(root) {
	const id = decodeURIComponent(window.location.hash.slice(1));
	const button = id && root.querySelector(`[data-board] [aria-controls="${CSS.escape(id)}"]`);
	if (!button) {
		return;
	}
	activate([...button.closest('[data-board]').querySelectorAll('[aria-controls]')], button, 'aria-pressed');
	revealTabsAround(button);
	button.closest('[data-board]').scrollIntoView({ block: 'nearest' });
}

export function enhanceBoards(root) {
	for (const board of root.querySelectorAll('[data-board]')) {
		const buttons = [...board.querySelectorAll('button[aria-controls]')];
		board.addEventListener('click', event => {
			const button = event.target.closest('button[aria-controls]');
			if (button) {
				activate(buttons, button, 'aria-pressed');
			}
		});
	}
	pickFromHash(root);
	window.addEventListener('hashchange', () => pickFromHash(root));
}
