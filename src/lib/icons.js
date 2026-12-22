// Icons are extracted one WebP per icon into public/icons/; the data refers to them by file name, or null when
// the icon comes from the base game and is not embedded in the map.

export function iconUrl(iconName, baseUrl = '/') {
	return iconName ? `${baseUrl}icons/${iconName}.webp` : null;
}
