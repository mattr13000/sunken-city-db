// Toggle the site menu on small screens.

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
