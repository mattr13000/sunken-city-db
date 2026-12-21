// Turns Warcraft III tooltip text into safe HTML: |cAARRGGBB starts a colour, |r ends it, |n and \n break lines.
// Text is escaped first, so tooltips from the map can never inject markup.

const COLOR_CODE = /\|c[0-9a-fA-F]{2}([0-9a-fA-F]{6})|\|r/g;
const ANY_CODE = /\|c[0-9a-fA-F]{8}|\|r/g;
const LINE_BREAK = /\|n|\n/g;
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text) {
	return String(text ?? '').replace(/[&<>"']/g, character => HTML_ESCAPES[character]);
}

export function tooltipToHtml(text) {
	let isColorOpen = false;
	const html = escapeHtml(text).replace(COLOR_CODE, (_match, hex) => {
		if (hex) {
			const closing = isColorOpen ? '</span>' : '';
			isColorOpen = true;
			return `${closing}<span style="color:#${hex}">`;
		}
		if (!isColorOpen) {
			return '';
		}
		isColorOpen = false;
		return '</span>';
	});
	const balanced = isColorOpen ? `${html}</span>` : html;
	return balanced.replace(LINE_BREAK, '<br>');
}

export function tooltipToPlainText(text) {
	return String(text ?? '')
		.replace(ANY_CODE, '')
		.replace(LINE_BREAK, ' ')
		.trim();
}
