// Enhance the site menu and icon boards. Without scripts every board detail stays visible.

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

function pickFromHash(root) {
	const id = decodeURIComponent(window.location.hash.slice(1));
	const button = id && root.querySelector(`[data-board] [aria-controls="${CSS.escape(id)}"]`);
	if (!button) {
		return;
	}
	activate([...button.closest('[data-board]').querySelectorAll('[aria-controls]')], button, 'aria-pressed');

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
