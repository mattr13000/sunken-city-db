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
	const type = /^Type:/.test(tooltipToPlainText(lines[0]))
		? lines.shift().replace(/^((?:\|c[\da-f]{8}|\|r)*)Type:\s*/i, '$1')
		: '';
	const values = takeValues(lines);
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
	const parts = { attackType: '', armorType: '', armor: null, specializations: {}, offBuilds: [], extra: [] };
	let offBuilds = false;
	for (const line of (text ?? '').split('\n')) {
		const plain = tooltipToPlainText(line);
		const [name, pitch] = specializationPitch(line, names);
		if (plain.startsWith('Attack Type:')) {
			parts.attackType = plain.slice('Attack Type:'.length).trim();
		} else if (plain.startsWith('Armor Type:')) {
			const armor = plain.slice('Armor Type:'.length).trim();
			const match = armor.match(/\s*\((\d+)\)$/);
			parts.armorType = armor.replace(/\s*\(\d+\)$/, '');
			parts.armor = match ? Number(match[1]) : null;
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

const valueLine =
	/^[^:.]+:\s*[+-]?\d[\d.,%+ /-]*(?:\s+of (?:Current|Maximum) (?:Health|Mana)|\s*\(Unaffected by CDR\))?$/i;

const BEFORE_LAST = -2;

function takeValues(lines) {
	const values = [];
	while (lines.length) {
		const last = tooltipToPlainText(lines.at(-1));
		if (!last) {
			lines.pop();
		} else if (valueLine.test(last)) {
			values.unshift(lines.pop());
		} else if (last === '(Unaffected by CDR)' && valueLine.test(tooltipToPlainText(lines.at(BEFORE_LAST)))) {
			const qualifier = lines.pop();
			values.unshift(lines.pop() + ' ' + qualifier);
		} else {
			break;
		}
	}
	return values;
}
