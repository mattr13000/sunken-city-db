// Enable the home attribute filter after its buttons can respond.
const filter = document.querySelector('[data-class-filter]');
const buttons = filter.querySelectorAll('button');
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

filter.hidden = false;
