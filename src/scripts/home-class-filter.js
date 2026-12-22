// Home attribute filter: show the classes of one attribute, or all of them.
const buttons = document.querySelectorAll('[data-class-filter] button');
const classes = document.querySelectorAll('#home-classes [data-attribute]');

for (const button of buttons) {
	button.addEventListener('click', () => {
		for (const option of buttons) {
			option.setAttribute('aria-pressed', String(option === button));
		}

		for (const entry of classes) {
			entry.hidden = button.value !== 'All' && entry.dataset.attribute !== button.value;
		}
	});
}
