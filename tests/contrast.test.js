// Contrast checks for class names and selected tabs on the site theme.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listClasses } from '../src/lib/classes.js';
import { classAccentStyle, contrastRatio } from '../src/lib/contrast.js';

const EXPECTED_CLASS_COUNT = 21;
const MINIMUM_CONTRAST = 4.5;
const BLACK_ON_WHITE = 21;
const GREY_ON_WHITE = 4.54;
const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
// Readable colours of the classes whose own colour is too dark. Every other class keeps its colour.
const CORRECTED = {
	'Death Knight': '#eb7b8f',
	Tinker: '#b49893',
	Berserker: '#cc8f6a',
	'Demon Hunter': '#c982e1',
	Siren: '#dc7fb4',
	Shaman: '#41a1ff',
	Necromancer: '#ff6b90',
	Warlock: '#a494d1',
};
// Files that colour a class name.
const NAME_STYLES = ['styles/global.css', 'pages/index.astro', 'pages/mastery.astro', 'components/Sidebar.astro'];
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
		expect(style['--accent-text'], name).toBe(CORRECTED[name] ?? color);
	}
});

it('keeps both gold selected-tab styles readable across class pages', () => {
	expect(contrastRatio(token('text-on-accent'), token('accent'))).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
	expect(contrastRatio(token('accent'), token('title-bar'))).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
});

it('measures contrast like the WCAG reference values', () => {
	expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(BLACK_ON_WHITE);
	expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(GREY_ON_WHITE);
});

it.each(NAME_STYLES)('writes class names in the readable colour in %s', file => {
	const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
	expect(source).toMatch(/\bcolor: var\(--accent-text\b/);
	expect(source).not.toMatch(/\bcolor: var\(--accent[,)]/);
});
