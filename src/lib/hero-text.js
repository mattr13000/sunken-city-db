// Split map text for the hero header and table while keeping Warcraft color codes.
import { tooltipToPlainText } from './tooltip.js';

function coloredLines(text) {
	let color = '';
	return (text ?? '').split(/\|n|\r?\n/).map(line => {
		const prefix = color;
		for (const [code] of line.matchAll(/\|c[\da-f]{8}|\|r/gi)) {
			color = code === '|r' ? '' : code;
		}
		return prefix + line;
	});
}

export function tooltipParts(text) {
	const lines = coloredLines(text);
	const type = /^Type:/.test(tooltipToPlainText(lines[0])) ? lines.shift() : '';
	const values = [];
	while (lines.length) {
		const last = tooltipToPlainText(lines.at(-1));
		if (last && !/^[^:]+:\s*[+-]?\d[\d.,%+ /-]*$/.test(last)) break;
		const line = lines.pop();
		if (last) values.unshift(line);
	}

	const paragraphs = [];
	let paragraph = [];
	for (const line of [...lines, '']) {
		if (tooltipToPlainText(line)) {
			paragraph.push(line);
		} else if (paragraph.length) {
			paragraphs.push(paragraph.join('\n'));
			paragraph = [];
		}
	}
	return { type, values, paragraphs };
}

export function descriptionParts(text, names) {
	const parts = { attackType: '', armorType: '', specializations: {}, offBuilds: [], extra: [] };
	let offBuilds = false;
	for (const line of (text ?? '').split('\n')) {
		const plain = tooltipToPlainText(line);
		const [name, pitch] = specializationPitch(line, names);
		if (plain.startsWith('Attack Type:')) {
			parts.attackType = plain.slice('Attack Type:'.length).trim();
		} else if (plain.startsWith('Armor Type:')) {
			parts.armorType = plain
				.slice('Armor Type:'.length)
				.trim()
				.replace(/\s*\(\d+\)$/, '');
		} else if (plain.startsWith('Off-builds:')) {
			offBuilds = true;
		} else if (isOffBuild(offBuilds, plain)) {
			parts.offBuilds.push(line.slice(2));
		} else if (pitch) {
			parts.specializations[name] = pitch;
		} else if (isExtra(plain)) {
			parts.extra.push(line);
		}
	}
	return parts;
}

function specializationPitch(line, names) {
	const match = line.match(/^- (.+?) \((.+)\): (.+)$/);
	const name = tooltipToPlainText(match?.[1]);
	return names.includes(name) ? [name, { roles: match[2], description: match[3] }] : [];
}

function isExtra(plain) {
	return plain && plain !== '- N/A' && !/^(Specializations:|Stats:$|Primary Attribute \[)/.test(plain);
}

function isOffBuild(offBuilds, plain) {
	return offBuilds && plain.startsWith('- ') && plain !== '- N/A';
}
