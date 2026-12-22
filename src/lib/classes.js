// Read-only access to the extracted class database (src/data/classes.json, written by tools/extract).

import database from '../data/classes.json';

export const ATTRIBUTE_ORDER = ['Strength', 'Agility', 'Intelligence'];

export const mapName = database.map;
export const mapVersion = mapName.match(/\bv\d\S*/)?.[0];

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
