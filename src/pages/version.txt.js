// Expose the published package version for release checks without changing the page layout.
import { version } from '../../package.json';

export function GET() {
	return new Response(version);
}
