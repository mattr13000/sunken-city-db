# Release sheet

Use the web-release procedure on dev. Update main by fast-forward only after release checks pass.

## Version

- Version source: package.json and package-lock.json.
- Bump command: `npm version X.Y.Z --no-git-tag-version`.
- Version check after the build: `node tools/check-pages.mjs` compares dist/version.txt with package.json.

## Changelog

- File: CHANGELOG.md at the repository root, created with the first approved entry.
- Audience: Sunken City players.
- Format: one `## X.Y.Z — YYYY-MM-DD` heading per release, newest first, one short line per change the audience notices.

## Checks before a release

- Run `node .harness/run.mjs check lint test build` then `node tools/check-pages.mjs`.
- Run `npm run preview` and check /sunken-city-db/, a class portrait and shop filters.

## Delivery

- Channel: GitHub Pages with GitHub Actions as the source. Push dev, main and the annotated release tag after approval. Only main deploys.
- What a release interrupts: no server sessions. An open page may need a refresh if asset names change.
- Check the successful deployment SHA against the tag. Verify https://mattr13000.github.io/sunken-city-db/version.txt matches the release and repeat the preview checks on the live site.

## Rollback

- The maintainer can re-run all jobs of the previous successful main workflow in GitHub Actions while the run is eligible. Confirm the restored version and check the site.
- If unavailable, ship a corrective patch through the same release procedure. Never move or delete a pushed tag.
