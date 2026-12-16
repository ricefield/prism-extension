# Prism

## Keep the Chrome Web Store docs current

`docs/store/` is what gets pasted into the developer dashboard. Update it in the same change as the code:

- Permissions, host permissions or content-script matches change (`scripts/build.mjs`, `src/sites.js`):
  update `docs/store/permissions.md`, with a specific reason for each one.
- What Prism collects, stores or sends changes: update `docs/privacy.md` and the data-use answers in
  `docs/store/listing.md`.
- Visible UI changes: rebuild the screenshots (`scripts/screenshots.mjs`).
- A release: bump `version` in `scripts/build.mjs`. The store refuses a version it has already seen.

Before a submission, run `npm test` and both e2e suites (see README, Tests), then `npm run package`.
