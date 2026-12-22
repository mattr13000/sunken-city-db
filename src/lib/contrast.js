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

function readableAccent(color) {
	const channels = hexChannels(color);
	let candidate = color;
	// Mix with white in sRGB to preserve hue apart from rounding to whole channels.
	for (
		let step = 1;
		step <= MAX_CHANNEL && contrastRatio(candidate, CLASS_NAME_BACKGROUND) < MINIMUM_CONTRAST;
		step += 1
	) {
		const lighter = channels.map(channel => Math.round(channel + ((MAX_CHANNEL - channel) * step) / MAX_CHANNEL));
		candidate = '#' + lighter.map(channel => channel.toString(HEX_RADIX).padStart(2, '0')).join('');
	}
	return candidate;
}

export function classAccentStyle(color) {
	return { '--accent': color, '--accent-text': readableAccent(color) };
}
