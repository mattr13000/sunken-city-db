// Check reference table matching and shareable filter addresses.
import { expect, test } from 'vitest';
import { matchesRow, readReferenceQuery, writeReferenceQuery } from '../src/lib/reference-filter.js';

test('combines section, specialization and case-insensitive text', () => {
	const row = { show: 'specs', spec: ['0', '2'], text: 'Fire Stuns' };
	expect(matchesRow(row, { show: 'specs', spec: 'emerald', q: ' STUN ' }, '2')).toBe(true);
	expect(matchesRow(row, { show: 'specs', spec: 'ruby', q: '' }, '1')).toBe(false);
	expect(matchesRow(row, { show: 'abilities', q: '' })).toBe(false);
	expect(matchesRow(row, { q: 'heal' })).toBe(false);
	expect(matchesRow({ show: 'talents', text: 'Fire' }, { q: 'fire' }, '2')).toBe(true);
});

test('combines type and class with any stat in a row', () => {
	const row = { type: 'class', class: 'rogue', stat: ['haste', 'armor'], text: 'Blade' };
	expect(matchesRow(row, { type: 'class', class: 'rogue', stat: 'armor', q: 'blade' })).toBe(true);
	expect(matchesRow(row, { class: 'mage', stat: 'armor' })).toBe(false);
	expect(matchesRow(row, { class: 'rogue', stat: 'health' })).toBe(false);
	expect(matchesRow({ type: 'epic', text: 'Blade' }, { class: 'rogue' })).toBe(false);
});

test('reads only known group options and keeps the text', () => {
	const groups = { spec: ['', 'emerald'], show: ['', 'talents'] };
	expect(readReferenceQuery('?spec=emerald&show=unknown&q=fire+stun', groups)).toEqual({
		spec: 'emerald',
		show: '',
		q: 'fire stun',
	});
	expect(readReferenceQuery('?type=support', { type: ['', 'support'] })).toEqual({ type: 'support', q: '' });
});

test('omits defaults and preserves the fragment when writing an address', () => {
	expect(writeReferenceQuery({ spec: 'emerald', show: '', q: 'fire & stun' }, '#talent-1')).toBe(
		'?spec=emerald&q=fire+%26+stun#talent-1',
	);
	expect(writeReferenceQuery({ type: '', q: ' ' }, '#glyph')).toBe('#glyph');
});

test('drops a fragment when a filter change hides its row', () => {
	expect(writeReferenceQuery({ show: 'abilities', q: '' }, '#talent-1', true)).toBe('?show=abilities');
});
