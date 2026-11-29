# AGENTS.md

## Project Rules

- Keep extraction reproducible from the committed workbook in `sources/`.
- Keep ThepExcel source attribution in public docs when changing source-data behavior.
- Treat canonical JSON as the source for every generated format after extraction.
- Do not hand-edit generated files under `dist/`; change extractors or generators instead.
- The `build` command cleans `dist/` before writing new outputs. Read canonical data before cleanup if the command needs `dist/thai-postal-codes.json`.
- Preserve Thai source text exactly except for whitespace normalization.
- Prefer small, focused changes. Avoid unrelated refactors.
- Keep public CLI behavior documented in both `README.md` and `README.en.md`.
- `package.json` is the only place a version is written. `src/cli.js` reads it through `createRequire`; never hardcode a version string in `src/`.
- Keep the ThepExcel attribution and the "not an official database" warning in both READMEs.

## Data Rules

- Canonical fields, in this exact key order: `id`, `provinceId`, `province`, `provinceEn`, `districtId`, `district`, `districtEn`, `subdistrictId`, `subdistrict`, `subdistrictEn`, `postalCode`, `region`, `regionGroup`, `tourismRegion`, `bangkokMetropolitan`, `provinceSlug`, `districtSlug`, `subdistrictSlug`. Do not reorder, add, or drop keys without a major version bump.
- The English names come from the postal-code table's own English columns when the table has them, and otherwise from `TambonDatabase` joined on `TambonID`.
- Prefer English names for generated slugs; fall back to Thai names when English is missing.
- Postal codes must be stored as strings.
- Sort records by province, district, subdistrict, and postal code.
- Deduplicate exact province/district/subdistrict/postal-code combinations.
- DB generators should keep both combined and relational output modes unless a user explicitly narrows the scope.
- Relational DB output uses `provinces`, `districts`, `subdistricts`, and `postal_codes`.
- Core plain-data outputs should include both combined files and split relational files under `dist/relational/`.

## DOPA Code and Region Contract

Administrative ids are DOPA codes taken from the `ThepExcelTambon` table, joined to the postal-code table on `TambonID` (compare as strings). The four region fields come from the same joined row:

| field | source column | shape |
|---|---|---|
| `provinceId` | `ProvinceID` | number, 2 digits (e.g. `81`) |
| `districtId` | `DistrictID` | number, 4 digits (e.g. `8103`) |
| `subdistrictId` | `TambonID` | number, 6 digits (e.g. `810303`) |
| `region` | `ภูมิภาคอย่างเป็นทางการ` | string |
| `regionGroup` | `ภูมิภาคแบบสี่ภูมิภาค` | string |
| `tourismRegion` | `ภูมิภาคการท่องเที่ยวแห่งประเทศไทย` | string |
| `bangkokMetropolitan` | `กรุงเทพปริมณฑลต่างจังหวัด` | string |

- Codes come from the source workbook. Never derive an id from a record's position, a name, a slug, or another code, and never synthesize a code for a row the workbook cannot match. Harden names and slugs against duplicates instead.
- A missing code becomes `null`. Do not guess, backfill from a neighbouring record, or fall back to a running number.
- Ids are JSON numbers, not strings. The workbook stores `DistrictID` as text and `TambonID` as a number; coerce every code with `Number()` and turn a cell that is not a whole number into `null` instead of `NaN` or a string.
- The codes are hierarchical: `subdistrictId` carries `districtId` in its first 4 digits and `districtId` carries `provinceId` in its first 2. Do not recompute and overwrite the workbook values from that pattern; use it only to spot a corrupt join.
- In relational output `provinces.id` is `provinceId`, `districts.id` is `districtId`, and `subdistricts.id` is `subdistrictId`, with `districts.provinceId` and `subdistricts.districtId` as the foreign keys. This replaced the sequential ids of 0.1.0 and is a breaking change.
- `postal_codes` keeps its 0.1.0 column set: a sequential junction `id`, `subdistrictId`, and `postalCode`. The `subdistrictId` values moved to subdistrict codes with `subdistricts.id`, and one subdistrict can hold several postal codes, so a subdistrict appears in more than one canonical record.
- Canonical `id` stays the running record number in canonical output order. It is not a DOPA code, and it shifts when the workbook changes.

## Verification

- Use `npm test` for unit tests.
- Use `npm run build:outputs` after placing the real source workbook at `sources/thai-postal-codes.xlsx`.
