// Loads the name index on demand and manages the shared search combobox.
import { matchSearch, MIN_QUERY_LENGTH, searchText } from '../lib/search.js';

const RESULT_LIMIT = 12;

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
		this.popup.style.left = bounds.left + 'px';
		this.popup.style.top = bounds.bottom + 'px';
		this.popup.style.setProperty('--search-input-width', bounds.width + 'px');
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

	async update() {
		const current = ++this.revision;
		const query = this.input.value;
		if (searchText(query).length < MIN_QUERY_LENGTH) {
			this.close();
			return;
		}

		this.list.replaceChildren();
		this.select(-1);
		this.status.textContent = 'Loading search index...';
		this.positionPopup();
		this.popup.showPopover();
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
			const entries = await this.indexRequest;
			if (current !== this.revision) return;
			const matches = matchSearch(entries, query);
			this.list.append(...matches.slice(0, RESULT_LIMIT).map((entry, position) => this.linkFor(entry, position)));
			const remaining = matches.length - RESULT_LIMIT;
			this.status.textContent =
				matches.length === 0
					? 'No matching names.'
					: remaining > 0
						? `${remaining} more results. Type more to narrow the list.`
						: '';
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
			const last = this.list.children.length - 1;
			const next = key === 'ArrowDown' ? Math.min(last, this.active + 1) : this.active - 1;
			this.select(next < 0 ? last : next);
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
		this.list.addEventListener('pointerdown', event => event.preventDefault());
		this.list.addEventListener('click', event => {
			const link = event.target.closest('a');
			if (!link) return;
			this.close();
			const sameEntry = link.hash && link.href === location.href;
			if (sameEntry && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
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
