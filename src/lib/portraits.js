// Check the generated assets at build time.
export function hasPortrait(id, files) {
	return files.has(id + '.webm') && files.has(id + '.webp');
}
