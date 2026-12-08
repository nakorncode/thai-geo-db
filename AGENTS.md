# AGENTS.md

## Project Rules

- Keep extraction reproducible from the committed workbook in `sources/`. The workbook is the source of truth for names and codes; do not correct its data here.
- Treat canonical JSON as the source for every generated format after extraction.
- Do not hand-edit generated files under `dist/`; change extractors or generators, run `npm run build`, and commit the result.
- `src/schema.js` is the only description of tables, fields, and columns. Add or change a field there and in `lib/index.d.ts`.
- Output must be reproducible byte for byte (SQLite: content for content). No timestamps, random values, or machine paths.
- The npm package ships data and `lib/` with no runtime dependencies. Tooling libraries are `devDependencies`.
- Preserve Thai source text exactly except for whitespace normalization.
- Prefer small, focused changes. Avoid unrelated refactors.
- Keep public CLI behavior documented in both `README.md` (Thai) and `README.en.md`.
- Keep the ThepExcel attribution and the "not an official database" warning in both READMEs.
- `package.json` is the only place a version is written. `src/cli.js` reads it through `createRequire`.

## Data Rules

- Every code is a string: `provinceId` (2 digits), `districtId` (4), `tambonId` (6), postal codes (5).
- Codes come from the workbook. Never derive one from a position, name, or slug.
- Combined records have no `id`; `fullSlug` with `postalCode` identifies a record. `fullSlug` identifies a subdistrict.
- Relational `id` values are DOPA codes. `postal_codes` is keyed on `subdistrictId` and `postalCode`.
- Join and group on codes, never on slugs: district and subdistrict slugs can repeat.
- Extraction records are sorted by province, district, subdistrict, and postal code; relational tables are sorted by code.
- Deduplicate exact province/district/subdistrict/postal-code combinations.
- Prefer English names for generated slugs; fall back to Thai names when English is missing.
- DB generators keep both combined and relational output modes.
- Removing or renaming a field, or changing an id, is a major version.

## Verification

- `npm test` for unit tests.
- `npm run verify:dist` after any change to `src/` or `sources/`.
- `npm run verify:formats` after changing a writer.
- `npm run verify:databases` after changing SQL or MongoDB output (needs Docker).
- `npm run verify:package` after changing `lib/` or `package.json`.

## Release

- Only the owner decides the version. Set it in `package.json` and `package-lock.json`, rename the `Unreleased` section of `CHANGELOG.md` to that version, merge, then push the tag `v<version>`.
- `.github/workflows/release.yml` verifies the tag, publishes to npm when the `NPM_TOKEN` secret exists, and creates the GitHub release with the data archive.
