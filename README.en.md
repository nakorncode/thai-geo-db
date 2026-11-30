# Thai Geo DB

Node.js tooling for converting Thai geographic data from Excel into reusable formats such as JSON, YAML, CSV, plain text, PostgreSQL/MySQL SQL, and MongoDB seed scripts.

Records carry the DOPA province, district, and subdistrict codes plus four region fields, so you can join the data to other Thai administrative datasets instead of matching by name.

The extractor reads the Excel table named `รหัสไปรษณีย์`, which maps `subdistrict`, `district`, `province`, and `postalCode`.

The extractor also reads `TambonDatabase` (table `ThepExcelTambon`) and joins English province, district, and subdistrict names, the DOPA codes, and the region fields by `TambonID`.

## Install

```bash
npm install
```

Place the source workbook at:

```text
sources/thai-postal-codes.xlsx
```

## Data Source and Credit

The source data comes from ThepExcel: [Thailand Tambon, District, Province, and Postal Code Database V3](https://www.thepexcel.com/thailand-tambon-database/)

The example Excel workbook is available from ThepExcel on GitHub:

```text
https://github.com/ThepExcel/download/blob/master/ThepExcel-Thailand-Tambon.xlsx
```

This project only converts the workbook into reusable formats. It is not an official government database. Please verify the data with appropriate sources before using it in critical work.

## Extract Data from XLSX

```bash
npm run extract
```

Or pass a custom path:

```bash
npx thai-geo-db extract --source sources/thai-postal-codes.xlsx --table "รหัสไปรษณีย์"
```

This creates canonical data at `dist/thai-postal-codes.json`.

Slug style can be selected:

```bash
npx thai-geo-db extract --slug-style slug-case
npx thai-geo-db extract --slug-style PascalCase
npx thai-geo-db extract --slug-style camelCase
npx thai-geo-db extract --slug-style snake_case
npx thai-geo-db extract --slug-style UPPER_UNDERSCORE_CASE
```

The default is `slug-case`. Slugs use English names first and fall back to Thai when English is unavailable.

Slugs are derived from names and are not unique: districts `1413` บางซ้าย and `1404` บางไทร both produce `bang-sai`, and subdistricts `500911` แม่ข่า and `500910` แม่คะ both produce `mae-kha`. Join on the DOPA code, never on a slug.

## Build All Outputs

```bash
npm run build:outputs
```

Generated files:

- `dist/thai-postal-codes.json`
- `dist/thai-postal-codes.jsonl`
- `dist/thai-postal-codes.csv`
- `dist/thai-postal-codes.txt`
  - A plain listing of four tab-separated columns: subdistrict, district, province, and postalCode. It has no header, no DOPA codes, and no region fields. The coded data lives in JSON (including `.jsonl`), CSV, YAML, SQL, and MongoDB.
- `dist/thai-postal-codes.yaml`
- `dist/relational/provinces.*`
- `dist/relational/districts.*`
- `dist/relational/subdistricts.*`
- `dist/relational/postal-codes.*`
- `dist/sql/postgresql.sql`
- `dist/sql/postgresql-relational.sql`
- `dist/sql/mysql.sql`
- `dist/sql/mysql-relational.sql`
- `dist/mongodb/thai-postal-codes.mongodb.js`
- `dist/mongodb/thai-postal-codes.relational.mongodb.js`

Every `build` run clears the output directory before writing new files, so stale files do not remain in `dist/`.

## Interactive CLI

```bash
npm run wizard
```

The wizard lets users choose output formats, output directory, SQL dialects, table name, column names, and SQL options such as `DROP TABLE`, `CREATE TABLE`, and `INSERT`.

## DB Output Layout

The default DB output layout is `both`, which generates both the combined single-table output and relational output.

```bash
npx thai-geo-db build --format postgresql --db-layout both
npx thai-geo-db build --format postgresql --db-layout combined
npx thai-geo-db build --format postgresql --db-layout relational
```

Combined single-table output:

- `thai_postal_codes`

Relational output:

- `provinces` (id is the DOPA province code, plus `region`, `region_group`, and `tourism_region`)
- `districts` (id is the DOPA district code, `province_id` is the province code)
- `subdistricts` (id is the DOPA subdistrict code, `district_id` is the district code)
- `postal_codes` (id is a sequential junction id, `subdistrict_id` is the subdistrict code)

Relational rows are keyed on the DOPA code, never on the Thai name: `provinces` groups on `provinceId`, `districts` on `districtId`, and `subdistricts` on `subdistrictId`, so two sibling entities that share a name stay two rows. The SQL seed keeps its name-uniqueness constraints (`provinces.name`, and one name per parent in `districts` and `subdistricts`), so a same-parent duplicate name is rejected on load as a source-data error to fix upstream. A record missing any of the three codes has no key in that model, so it is left out of the four relational outputs while the combined files keep every record. Relational files can therefore hold fewer rows than the combined files. When a record is excluded, `build` writes one warning line to stderr, for example:

```text
thai-geo-db: warning: excluded 2 records with a missing province, district or subdistrict code from the relational outputs; they appear only in the combined files.
```

## Custom SQL Example

```bash
npx thai-geo-db build \
  --format postgresql \
  --table locations \
  --column-postal-code zip_code
```

Defaults:

- Table: `thai_postal_codes`
- Columns, in order: `id`, `province`, `province_en`, `district`, `district_en`, `subdistrict`, `subdistrict_en`, `province_id`, `district_id`, `subdistrict_id`, `region`, `region_group`, `tourism_region`, `bangkok_metropolitan`, `postal_code`
- The combined CSV file adds `provinceSlug`, `districtSlug`, and `subdistrictSlug` after `postal_code`; JSONL keeps the canonical key order; SQL output omits the slugs
- `--column-*` renames the eight 0.1.0 columns. The columns added in 2.0.0 keep these names.

The `--table` and `--column-*` options apply to the combined single-table SQL output. Relational SQL uses the standard table names `provinces`, `districts`, `subdistricts`, and `postal_codes`.

Relational table or MongoDB collection names can be changed:

```bash
npx thai-geo-db build \
  --format postgresql mongodb \
  --db-layout relational \
  --table-provinces geo_provinces \
  --table-districts geo_districts \
  --table-subdistricts geo_subdistricts \
  --table-postal-codes geo_postal_codes
```

## Data Model

```json
{
  "id": 1,
  "provinceId": 81,
  "province": "กระบี่",
  "provinceEn": "Krabi",
  "districtId": 8103,
  "district": "เกาะลันตา",
  "districtEn": "Ko Lanta",
  "subdistrictId": 810303,
  "subdistrict": "เกาะกลาง",
  "subdistrictEn": "Ko Klang",
  "postalCode": "81120",
  "region": "ภาคใต้",
  "regionGroup": "ภาคใต้",
  "tourismRegion": "ภาคใต้",
  "bangkokMetropolitan": "ต่างจังหวัด",
  "provinceSlug": "krabi",
  "districtSlug": "ko-lanta",
  "subdistrictSlug": "ko-klang"
}
```

Canonical records use this key order:

`id`, `provinceId`, `province`, `provinceEn`, `districtId`, `district`, `districtEn`, `subdistrictId`, `subdistrict`, `subdistrictEn`, `postalCode`, `region`, `regionGroup`, `tourismRegion`, `bangkokMetropolitan`, `provinceSlug`, `districtSlug`, `subdistrictSlug`

The combined CSV file keeps the same fields but moves `postalCode` behind the region fields. Combined JSONL keeps the canonical key order exactly. SQL output uses snake_case column names and drops the slug columns.

Thai and English text is preserved from the source, except for whitespace normalization. Postal codes are always strings.

## DOPA Codes and Region Fields

The DOPA ids are numbers taken from the workbook: `provinceId` is 2 digits, `districtId` is 4, and `subdistrictId` is 6. The codes are hierarchical, so `810303` is province `81`, district `8103`, subdistrict `810303`.

The extractor reads every code from `ThepExcelTambon`, joined on `TambonID`, and never invents one. A row whose code is absent in the workbook gets `null` rather than a guess, and no code is derived from a record's position, name, or slug.

The region fields copy four workbook columns: `region` is ภูมิภาคอย่างเป็นทางการ, `regionGroup` is ภูมิภาคแบบสี่ภูมิภาค, `tourismRegion` is ภูมิภาคการท่องเที่ยวแห่งประเทศไทย, and `bangkokMetropolitan` is กรุงเทพปริมณฑลต่างจังหวัด. In the committed workbook those columns hold 0 empty cells.

## Relational Ids Are DOPA Codes (Breaking Change from 0.1.0)

In 2.0.0 the relational `id` values are the DOPA codes from the source workbook instead of the sequential numbers 1, 2, 3 that 0.1.0 generated:

```json
{ "id": 81, "name": "กระบี่", "nameEn": "Krabi", "slug": "krabi", "region": "ภาคใต้", "regionGroup": "ภาคใต้", "tourismRegion": "ภาคใต้" }
```

- `provinces.id` is the province code, plus `region`, `regionGroup`, and `tourismRegion`
- `districts.id` is the district code and `districts.provinceId` is the province code
- `subdistricts.id` is the subdistrict code and `subdistricts.districtId` is the district code
- `postal-codes` keeps its 0.1.0 columns: a sequential junction `id` with `subdistrictId` and `postalCode`. The `subdistrictId` values changed with `subdistricts.id`, so they now hold subdistrict codes.

If you stored `provinces.id` as 1..77, or joined on a subdistrict's sequential id, your existing data needs a mapping step before it works with 2.0.0 output.

The canonical `id` field is still the running record number in canonical output order, not a DOPA code, because one subdistrict can hold several postal codes. The workbook committed under `sources/` yields 7,537 canonical records.

## Development

```bash
npm test
```

Do not hand-edit files in `dist/`. Update logic in `src/` and regenerate outputs.

## License

MIT

## Credit

This codebase was developed by NakornCode with GPT-5.5 assistance for code generation and refinement.
