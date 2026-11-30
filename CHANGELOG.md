# Changelog

Notable changes to `thai-geo-db`, newest first. Versions follow Semantic Versioning: the canonical field set and the relational ids are part of the public contract, so a change to either one is a major version.

## 2.0.0

The data contract grew DOPA codes and region fields, and the relational ids changed from sequential numbers to the codes themselves.

### Breaking changes

- Relational ids are now the DOPA codes from the source workbook. `provinces.id` is `ProvinceID` (2 digits, e.g. `10`), `districts.id` is `DistrictID` (4 digits, e.g. `1001`), and `subdistricts.id` is `TambonID` (6 digits, e.g. `100105`).
- 0.1.0 assigned sequential ids to those tables in row order. Any foreign key, join, or cached lookup built on the 0.1.0 numbers must be re-mapped, and `provinces.id` is no longer 1..77.
- `postal-codes` keeps its 0.1.0 columns, but its `subdistrictId` values changed with `subdistricts.id`, so rows that used to point at a sequential subdistrict id now hold subdistrict codes.
- Writing 0.1.0-shaped data into a 2.0.0 schema is not a supported upgrade path. Regenerate the outputs and migrate stored ids.
- Relational outputs can hold fewer rows than the combined outputs: a canonical record missing any of the three codes is excluded from the relational layer, so the two row counts no longer match.

### Added

- Canonical fields `provinceId`, `districtId`, and `subdistrictId`. They are numbers, read from `ThepExcelTambon` and joined on `TambonID`.
- Canonical fields `region`, `regionGroup`, `tourismRegion`, and `bangkokMetropolitan`, copied from the workbook columns `ภูมิภาคอย่างเป็นทางการ`, `ภูมิภาคแบบสี่ภูมิภาค`, `ภูมิภาคการท่องเที่ยวแห่งประเทศไทย`, and `กรุงเทพปริมณฑลต่างจังหวัด`.
- Relational columns `provinces.region`, `provinces.regionGroup`, and `provinces.tourismRegion`.
- Combined output columns `province_id`, `district_id`, `subdistrict_id`, `region`, `region_group`, `tourism_region`, and `bangkok_metropolitan`.

### Changed

- Canonical records use a fixed key order: `id`, `provinceId`, `province`, `provinceEn`, `districtId`, `district`, `districtEn`, `subdistrictId`, `subdistrict`, `subdistrictEn`, `postalCode`, `region`, `regionGroup`, `tourismRegion`, `bangkokMetropolitan`, `provinceSlug`, `districtSlug`, `subdistrictSlug`.
- The package description names the DOPA codes and the region fields.
- `--version` now reads the version from `package.json` through `createRequire`, replacing the hardcoded `0.1.0` string, so the CLI and the package can no longer disagree.
- `README.md`, `README.en.md`, and `AGENTS.md` document the code contract, the region fields, and the breaking id change.

### Fixed

- Relational identity came from the Thai name and now comes from the DOPA code: `provinces` groups on `provinceId`, `districts` on `districtId`, and `subdistricts` on `subdistrictId`. Sibling codes that shared a name used to collapse into one row, and the second code disappeared; both rows now stay.
- A record missing any of `provinceId`, `districtId`, or `subdistrictId` is excluded from all four relational outputs, kept in the combined outputs, and reported once on stderr, for example `thai-geo-db: warning: excluded 2 records with a missing province, district or subdistrict code from the relational outputs; they appear only in the combined files.`

### Unchanged

- `dist/thai-postal-codes.txt` is unchanged and carries no codes: four tab-separated columns (subdistrict, district, province, `postalCode`) with no header and no region fields.
- `postal_codes` keeps its 0.1.0 column set: a sequential junction `id`, `subdistrictId`, and `postalCode`.
- Postal codes remain strings, slugs keep their 0.1.0 rules and styles, and no CLI flag was added or removed.
- Slugs carry no uniqueness constraint and can collide: districts `1413` บางซ้าย and `1404` บางไทร both slug to `bang-sai`, and subdistricts `500911` แม่ข่า and `500910` แม่คะ both slug to `mae-kha`. Join on the DOPA code, not on a slug.
- `id` on a canonical record is still the running record number in canonical output order. One subdistrict can hold several postal codes, so it is not a DOPA code.

### Verified against the committed workbook

- `Table4` holds 7,537 postal-code rows; `ThepExcelTambon` holds 7,436 rows with 7,436 unique `TambonID`.
- The `TambonID` join misses 0 rows and yields 77 distinct `ProvinceID` values and 928 distinct `DistrictID` values.
- The region columns hold 0 empty cells, and the two columns shared with `Table4` disagree on 0 rows.
- No same-name siblings: 0 districts share a name inside one province, 0 subdistricts share a name inside one district, and no province name carries two province codes.

## 0.1.0

The initial line of work: extract the workbook, normalize it, and generate every output format from one canonical file.

### Added

- Extraction from the `รหัสไปรษณีย์` table of the source workbook, joining `TambonDatabase` on `TambonID` for English province, district, and subdistrict names.
- Canonical JSON at `dist/thai-postal-codes.json`, with JSONL, CSV, TXT, and YAML companions.
- Split relational files under `dist/relational/` for `provinces`, `districts`, `subdistricts`, and `postal-codes`.
- PostgreSQL and MySQL seed scripts for combined and relational layouts, plus MongoDB seed scripts for both layouts.
- Sequential ids: `1..n` for canonical records and for each relational table.
- Slug styles `slug-case`, `snake_case`, `camelCase`, `PascalCase`, `UPPER_UNDERSCORE_CASE`, `lowercase`, and `UPPERCASE`, defaulting to `slug-case` with an English-name-first fallback to Thai.
- The `extract`, `build`, and `wizard` commands, including `--db-layout`, table and column renaming, and SQL `DROP TABLE` / `CREATE TABLE` / `INSERT` options.
