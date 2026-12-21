// Read-only access to the extracted class database (src/data/classes.json, written by tools/extract).

import database from '../data/classes.json';

export const ATTRIBUTE_ORDER = ['Strength', 'Agility', 'Intelligence'];

export const mapName = database.map;

export function listClasses() {
	return database.classes;
}

export function groupClassesByAttribute() {
	return ATTRIBUTE_ORDER.map(attribute => ({
		attribute,
		classes: database.classes.filter(entry => entry.attribute === attribute),
	}));
}

export function findClass(classId) {
	return database.classes.find(entry => entry.id === classId) ?? null;
}

export function talentsOnPage(heroClass, pageNumber) {
	return heroClass.talents.filter(talent => talent.page === pageNumber);
}

// Inline style that shows one cell of the icon atlas at the requested size, or null when the map lacks the icon.
export function iconSpriteStyle(iconIndex, sizeInPixels, atlasUrl) {
	if (iconIndex < 0) {
		return null;
	}
	const { columns, rows } = database.icons;
	const column = iconIndex % columns;
	const row = Math.floor(iconIndex / columns);
	return [
		`width:${sizeInPixels}px`,
		`height:${sizeInPixels}px`,
		`background-image:url(${atlasUrl})`,
		`background-size:${columns * sizeInPixels}px ${rows * sizeInPixels}px`,
		`background-position:-${column * sizeInPixels}px -${row * sizeInPixels}px`,
	].join(';');
}
