// Check that moving tooltip text into columns preserves the map text.
import assert from 'node:assert/strict';
import { test } from 'vitest';
import data from '../src/data/classes.json' with { type: 'json' };
import { descriptionParts, tooltipParts } from '../src/lib/hero-text.js';
import { tooltipToPlainText } from '../src/lib/tooltip.js';

const words = text => tooltipToPlainText(text).replace(/\s+/g, ' ');

test('all hero tooltips retain their text in reading order', () => {
	for (const hero of data.classes) {
		for (const entry of [...hero.abilities, ...hero.talents]) {
			const { type, paragraphs, values } = tooltipParts(entry.tooltip);
			assert.equal(words([type, ...paragraphs, ...values].join(' ')), words(entry.tooltip), entry.name);
		}
	}
});

test('tooltip columns retain colors across breaks', () => {
	assert.deepEqual(tooltipParts('|cffff0000Type: Active|n|nBody|nCost: 10|r'), {
		type: '|cffff0000Type: Active',
		paragraphs: ['|cffff0000Body'],
		values: ['|cffff0000Cost: 10|r'],
	});
});

test('hero descriptions supply stats and specialization pitches or preserve the Tidewarrior introduction', () => {
	for (const hero of data.classes) {
		const parts = descriptionParts(
			hero.description,
			hero.specializations.map(spec => spec.name),
		);
		assert.ok(parts.attackType && parts.armorType, hero.id);
		if (hero.id === 'tidewarrior') {
			assert.match(words(parts.extra.join(' ')), /Riplash.*Crit, Summoner.*Swimming/);
			continue;
		}
		assert.deepEqual(Object.keys(parts.specializations).sort(), hero.specializations.map(spec => spec.name).sort());
	}
});
