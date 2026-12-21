// Tooltip rendering: colour codes become spans, text is escaped, and unbalanced codes never leak markup.
import { describe, expect, it } from 'vitest';

import { escapeHtml, tooltipToHtml, tooltipToPlainText } from '../src/lib/tooltip.js';

describe('tooltipToHtml', () => {
	it('turns a colour code and its reset into a span', () => {
		expect(tooltipToHtml('Deals |cffffcc0020|r damage')).toBe('Deals <span style="color:#ffcc00">20</span> damage');
	});

	it('closes the previous colour when a new one starts without a reset', () => {
		expect(tooltipToHtml('|cffff0000A|cff00ff00B|r')).toBe(
			'<span style="color:#ff0000">A</span><span style="color:#00ff00">B</span>',
		);
	});

	it('closes a colour left open at the end and drops a stray reset', () => {
		expect(tooltipToHtml('|r|cff112233open')).toBe('<span style="color:#112233">open</span>');
	});

	it('escapes markup from the map text', () => {
		expect(tooltipToHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
	});

	it('turns |n and newlines into line breaks', () => {
		expect(tooltipToHtml('one|ntwo\nthree')).toBe('one<br>two<br>three');
	});
});

describe('tooltipToPlainText', () => {
	it('removes colour codes and line breaks', () => {
		expect(tooltipToPlainText('|cffffcc0015%|r of Mastery\nper point')).toBe('15% of Mastery per point');
	});
});

describe('escapeHtml', () => {
	it('escapes quotes and ampersands', () => {
		expect(escapeHtml(`a & "b" 'c'`)).toBe('a &amp; &quot;b&quot; &#39;c&#39;');
	});
});
