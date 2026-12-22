// Compute readable class text colours while keeping the original accents for decoration.
import { readFileSync } from 'node:fs';

const MINIMUM_CONTRAST = 4.5;
const MAX_CHANNEL = 255;
// The hovered card and table row, plus the active sidebar row, use the lightest class-name surface.
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const CLASS_NAME_BACKGROUND = tokens.match(/--color-hover:\s*(#[\da-f]{6})\b/i)[1];
const HEX_RADIX = 16;
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_EXPONENT = 2.4;
const CONTRAST_OFFSET = 0.05;
// WCAG relative luminance weights for red, green and blue.
const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
const LUMINANCE_WEIGHTS = [RED_WEIGHT, GREEN_WEIGHT, BLUE_WEIGHT];

function hexChannels(hex) {
	return hex
		.slice(1)
		.match(/.{2}/g)
		.map(channel => Number.parseInt(channel, HEX_RADIX));
}

function toHex(channels) {
	const pairs = channels.map(channel =>
		Math.round(channel * MAX_CHANNEL)
			.toString(HEX_RADIX)
			.padStart(2, '0'),
	);
	return `#${pairs.join('')}`;
}

function luminance(hex) {
	return hexChannels(hex).reduce((sum, channel, index) => {
		const value = channel / MAX_CHANNEL;
		const linear =
			value <= SRGB_LINEAR_LIMIT
				? value / SRGB_LINEAR_DIVISOR
				: ((value + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_EXPONENT;
		return sum + linear * LUMINANCE_WEIGHTS[index];
	}, 0);
}

export function contrastRatio(first, second) {
	const levels = [luminance(first), luminance(second)];
	return (Math.max(...levels) + CONTRAST_OFFSET) / (Math.min(...levels) + CONTRAST_OFFSET);
}

// How far the channels can spread around an HSL lightness between 0 and 1.
const spread = lightness => 1 - Math.abs(2 * lightness - 1);

// Raise the HSL lightness only: mixing with white would turn the browns and reds grey.
function readableAccent(color) {
	const channels = hexChannels(color).map(channel => channel / MAX_CHANNEL);
	const start = (Math.max(...channels) + Math.min(...channels)) / 2;
	let candidate = color;
	for (
		let lightness = start;
		lightness < 1 && contrastRatio(candidate, CLASS_NAME_BACKGROUND) < MINIMUM_CONTRAST;
		lightness += 1 / MAX_CHANNEL
	) {
		const scale = spread(lightness) / (spread(start) || 1);
		candidate = toHex(channels.map(channel => lightness + (channel - start) * scale));
	}
	return candidate;
}

export function classAccentStyle(color) {
	return { '--accent': color, '--accent-text': readableAccent(color) };
}
