// Class pages must never request a partial or unrelated portrait.
import { describe, expect, it } from 'vitest';
import { hasPortrait } from '../src/lib/portraits.js';

describe('portrait availability', () => {
	it('requires the loop and the still for the same class', () => {
		const files = new Set(['druid.webp', 'druid.webm', 'mage.webp', 'monk.webm']);
		expect(hasPortrait('druid', files)).toBe(true);
		expect(hasPortrait('mage', files)).toBe(false);
		expect(hasPortrait('monk', files)).toBe(false);
		expect(hasPortrait('priest', files)).toBe(false);
	});
});
