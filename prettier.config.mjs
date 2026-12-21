// Code formatting settings. The harness lint check passes changed files only.
// endOfLine 'auto' keeps each file's line endings, so a Windows checkout with core.autocrlf passes.
/** @type {import("prettier").Config} */
export default {
	semi: true,
	singleQuote: true,
	trailingComma: 'all',
	printWidth: 120,
	tabWidth: 4,
	useTabs: true,
	arrowParens: 'avoid',
	endOfLine: 'auto',
};
