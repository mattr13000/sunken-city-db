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
			assert.equal(
				words([type && 'Type: ' + type, ...paragraphs, ...values].join(' ')),
				words(entry.tooltip),
				entry.name,
			);
		}
	}
});

test('tooltip columns retain colors across breaks', () => {
	assert.deepEqual(tooltipParts('|cffff0000Type: Active|n|nBody|nCost: 10|r'), {
		type: '|cffff0000Active',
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
		assert.equal(
			parts.armor,
			Number(words(hero.description.match(/^.*Armor Type:.*$/m)[0]).match(/\((\d+)\)$/)[1]),
		);
		if (hero.id === 'tidewarrior') {
			assert.match(words(parts.extra.join(' ')), /Riplash.*Crit, Summoner.*Swimming/);
			continue;
		}
		assert.deepEqual(parts.extra, [], hero.id);
		const offBuilds = hero.description.split('Off-builds')[1].split('\n').slice(1);
		assert.deepEqual(
			parts.offBuilds.map(words),
			offBuilds
				.map(words)
				.filter(line => line && line !== '- N/A')
				.map(line => line.slice(2)),
			hero.id,
		);
		assert.deepEqual(Object.keys(parts.specializations).sort(), hero.specializations.map(spec => spec.name).sort());
	}
});

test('trailing values include numeric qualifiers but exclude sentences', () => {
	const ability = name => data.classes.flatMap(hero => hero.abilities).find(entry => entry.name === name).tooltip;
	const bloodStrike = tooltipParts(ability('Blood Strike'));
	assert.deepEqual(bloodStrike.values.map(words), [
		'Damage: 60',
		'Health Restored: 20',
		'Blood Plague Damage: 3',
		'Health Cost: 10% of Current Health',
	]);
	assert.deepEqual(tooltipParts(ability('Bear Form')).values.map(words), ['Cooldown: 5.0 (Unaffected by CDR)']);
	assert.deepEqual(tooltipParts('Damage: 10 enemies will flee.').values, []);
});
