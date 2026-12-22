// Icons are extracted one WebP per icon into public/icons/; the data refers to them by file name, or null when
// the icon exists neither in the map nor in the local game the extractor read.

export function iconUrl(iconName, baseUrl = '/') {
	return iconName ? `${baseUrl}icons/${iconName}.webp` : null;
}
