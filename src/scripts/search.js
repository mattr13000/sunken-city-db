// Loads the name index on demand and manages the shared search combobox.
import { matchSearch, MIN_QUERY_LENGTH, searchText } from '../lib/search.js';

const RESULT_LIMIT = 10;

class SearchBox {
	constructor(root, basePath) {
		this.root = root;
		this.input = root.querySelector('input');
		this.popup = root.querySelector('[popover]');
		this.list = root.querySelector('[role="listbox"]');
		this.status = root.querySelector('[role="status"]');
		this.base = new URL(basePath, location.origin);
		this.revision = 0;
		this.active = -1;
	}

	positionPopup() {
		const bounds = this.input.getBoundingClientRect();
		this.popup.style.setProperty('--search-input-width', bounds.width + 'px');
		// The list can be wider than the box: keep it inside the window.
		const lastLeft = document.documentElement.clientWidth - this.popup.offsetWidth;
		this.popup.style.left = Math.min(bounds.left, lastLeft) + 'px';
		this.popup.style.top = bounds.bottom + 'px';
	}

	select(position) {
		this.active = position;
		for (const [index, option] of [...this.list.children].entries()) {
			option.setAttribute('aria-selected', String(index === this.active));
		}
		const option = this.list.children[this.active];
		if (option) {
			this.input.setAttribute('aria-activedescendant', option.id);
			option.scrollIntoView({ block: 'nearest' });
		} else {
			this.input.removeAttribute('aria-activedescendant');
		}
	}

	close() {
		this.revision += 1;
		this.popup.hidePopover();
		this.input.setAttribute('aria-expanded', 'false');
		this.select(-1);
	}

	linkFor(entry, position) {
		const link = document.createElement('a');
		const target = new URL(entry.href, this.base);
		if (target.pathname === location.pathname && target.hash) target.search = location.search;
		link.href = target.href;
		link.id = `database-result-${position}`;
		link.tabIndex = -1;
		link.setAttribute('role', 'option');
		link.setAttribute('aria-selected', 'false');

		const picture = document.createElement(entry.icon ? 'img' : 'span');
		if (entry.icon) {
			picture.src = new URL(entry.icon, this.base).href;
			picture.alt = '';
		} else {
			picture.className = 'database-search-icon-fallback';
			picture.setAttribute('aria-hidden', 'true');
			picture.textContent = entry.name.charAt(0);
		}
		const label = document.createElement('span');
		label.textContent = entry.name;
		const kind = document.createElement('small');
		kind.textContent = entry.kind;
		link.append(picture, label, kind);
		return link;
	}

	describe(count) {
		if (count > RESULT_LIMIT) return `First ${RESULT_LIMIT} of ${count} results. Type more to narrow the list.`;
		if (count === 0) return 'No matching names.';
		return count === 1 ? '1 result' : `${count} results`;
	}

	async update() {
		const current = ++this.revision;
		const query = this.input.value;
		if (searchText(query).length < MIN_QUERY_LENGTH) {
			this.close();
			return;
		}

		this.list.replaceChildren();
		this.select(-1);
		if (!this.entries) this.status.textContent = 'Loading search index...';
		this.popup.showPopover();
		this.positionPopup();
		this.input.setAttribute('aria-expanded', 'true');

		this.indexRequest ??= fetch(new URL('search.json', this.base))
			.then(response => {
				if (!response.ok) throw new Error('Search index unavailable');
				return response.json();
			})
			.catch(error => {
				this.indexRequest = undefined;
				throw error;
			});

		try {
			this.entries = await this.indexRequest;
			if (current !== this.revision) return;
			const matches = matchSearch(this.entries, query);
			this.list.append(...matches.slice(0, RESULT_LIMIT).map((entry, position) => this.linkFor(entry, position)));
			this.status.textContent = this.describe(matches.length);
		} catch {
			if (current === this.revision) {
				this.status.textContent = 'Search could not load. Type again or press Enter to retry.';
			}
		}
	}

	moveSelection(key) {
		if (!this.popup.matches(':popover-open')) {
			this.update();
		} else if (this.list.children.length) {
			const count = this.list.children.length;
			const previous = this.active > 0 ? this.active - 1 : count - 1;
			this.select(key === 'ArrowDown' ? (this.active + 1) % count : previous);
		}
	}

	onKey(event) {
		const open = this.popup.matches(':popover-open');
		if (event.key === 'Escape' && open) {
			event.preventDefault();
			this.close();
		} else if (event.key === 'Enter' && open) {
			event.preventDefault();
			if (!this.indexRequest) {
				this.update();
			} else {
				(this.list.children[this.active] ?? this.list.firstElementChild)?.click();
			}
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			this.moveSelection(event.key);
		}
	}

	bind() {
		this.input.addEventListener('input', () => this.update());
		this.input.addEventListener('focus', () => this.update());
		this.input.addEventListener('keydown', event => this.onKey(event));
		this.popup.addEventListener('pointerdown', event => event.preventDefault());
		this.list.addEventListener('click', event => {
			const link = event.target.closest('a');
			// A click with a modifier key opens a new tab or window: keep the list for the next one.
			if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			// Losing focus closes the list and the phone keyboard. The open phone menu would stay above the entry.
			this.input.blur();
			document.querySelector('[data-menu][aria-expanded="true"]')?.click();
			if (link.hash && link.href === location.href) {
				event.preventDefault();
				window.dispatchEvent(new HashChangeEvent('hashchange'));
				document.getElementById(decodeURIComponent(link.hash.slice(1)))?.scrollIntoView({ block: 'nearest' });
			}
		});
		this.input.addEventListener('blur', () => this.close());
		window.addEventListener('resize', () => this.close());
		document.addEventListener(
			'scroll',
			event => {
				if (event.target !== this.popup && this.popup.matches(':popover-open')) this.positionPopup();
			},
			{ capture: true },
		);
		this.root.hidden = false;
	}
}

export function enhanceSearch(root, basePath) {
	new SearchBox(root, basePath).bind();
}
