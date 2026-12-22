// Contrast checks for class names and selected tabs on the site theme.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listClasses } from '../src/lib/classes.js';
import { classAccentStyle, contrastRatio } from '../src/lib/contrast.js';

const EXPECTED_CLASS_COUNT = 21;
const MINIMUM_CONTRAST = 4.5;
const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const token = name => tokens.match(new RegExp(`--color-${name}: (#[a-f0-9]{6});`))[1];

it('makes all 21 class colours readable on every class-name surface', () => {
	const backgrounds = ['background', 'sidebar', 'surface', 'row-alternate', 'hover'].map(token);
	expect(listClasses()).toHaveLength(EXPECTED_CLASS_COUNT);
	for (const { name, color } of listClasses()) {
		const style = classAccentStyle(color);
		expect(style['--accent']).toBe(color);
		for (const background of backgrounds) {
			expect(contrastRatio(style['--accent-text'], background), name).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
		}
		if (backgrounds.every(background => contrastRatio(color, background) >= MINIMUM_CONTRAST)) {
			expect(style['--accent-text'], name).toBe(color);
		}
	}
});

it('keeps both gold selected-tab styles readable across class pages', () => {
	expect(contrastRatio(token('text-on-accent'), token('accent'))).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
	expect(contrastRatio(token('accent'), token('title-bar'))).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
});
