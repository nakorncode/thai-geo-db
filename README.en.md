# Thai Geo DB

Thailand provinces, districts, subdistricts, and postal codes as ready-to-use static files, for address forms, data matching, and database seeds.

- 77 provinces, 928 districts, 7,436 subdistricts, 7,537 subdistrict and postal code pairs
- Thai and English names, short and full, with four region groupings
- Identified by DOPA administrative codes, which stay stable across data updates
- JSON, CSV, Excel, SQL, SQLite, MongoDB, YAML, XML, Parquet, and TXT

Thai: [README.md](README.md)

The data comes from [ThepExcel](https://www.thepexcel.com/thailand-tambon-database/). This project is **not an official government database**; verify against an authoritative source before relying on it for anything important.

## Files

| Path | Content |
| --- | --- |
| `dist/relational/{provinces,districts,subdistricts,postal-codes}.*` | One level per file: json, jsonl, csv, txt (tab separated), yaml, xml, xlsx, parquet |
| `dist/sql/{postgresql,mysql,mssql}/<level>.sql` | One table per script, no foreign keys, loads on its own |
| `dist/sql/{postgresql,mysql,mssql}-relational.sql` | All four tables with foreign keys |
| `dist/sql/{postgresql,mysql,mssql}.sql` | One combined table |
| `dist/mongodb/*.mongodb.js` | Combined and relational seed scripts |
| `dist/thai-postal-codes.*` | Combined records; the xlsx and sqlite files also contain the relational tables |
| `dist/thai-postal-codes.tree.json`, `.tree.min.json` | Nested province, district, subdistrict, postal codes |

Direct links work with `https://raw.githubusercontent.com/nakorncode/thai-geo-db/main/<path>` or `https://cdn.jsdelivr.net/gh/nakorncode/thai-geo-db@main/<path>`. jsDelivr refuses `.xlsx` files, so use the `raw.githubusercontent.com` link for Excel. Replace `main` with a release tag or commit hash in production.

## npm

```bash
npm install @nakorncode/thai-geo-db
```

Requires a version newer than 2.0.0 (2.0.0 shipped only a CLI, no data). No dependencies; Node.js 20.10 or newer, TypeScript, and bundlers are supported.

```js
import { provinces, getDistricts, getSubdistricts, getPostalCodes, findByPostalCode } from '@nakorncode/thai-geo-db';

getDistricts('50');        // districts of Chiang Mai
getSubdistricts('5001');   // subdistricts of Mueang Chiang Mai
getPostalCodes('500101');  // ['50200']
findByPostalCode('50200'); // [{ postalCode, isMain, subdistrict, district, province }]
```

Also exported: `getProvince`, `getDistrict`, `getSubdistrict`, `districts`, `subdistricts`, `postalCodes`.

Raw files: `@nakorncode/thai-geo-db/provinces.json`, `districts.json`, `subdistricts.json`, `postal-codes.json`, `records.json`, `tree.json`.

## Database import

```bash
psql -d mydb -v ON_ERROR_STOP=1 -f dist/sql/postgresql-relational.sql
mysql --default-character-set=utf8mb4 mydb < dist/sql/mysql-relational.sql
sqlcmd -S localhost -d mydb -b -i dist/sql/mssql-relational.sql
mongosh mydb dist/mongodb/thai-postal-codes.relational.mongodb.js
```

The SQL scripts create tables and insert rows; they never drop existing tables.

## Data model

Every code is a **string** in every format. JSON, CSV, Excel, YAML, and XML use camelCase fields; SQL, SQLite, and Parquet use snake_case columns.

| Table | Fields |
| --- | --- |
| `provinces` | `id` (2 digits), `name`, `nameEn`, `slug`, `region`, `regionFourGroups`, `regionTourism`, `regionMetropolitan` |
| `districts` | `id` (4 digits), `provinceId`, `name`, `nameEn`, `nameFull`, `nameFullEn`, `slug` |
| `subdistricts` | `id` (6 digits), `districtId`, `provinceId`, `name`, `nameEn`, `nameFull`, `nameFullEn`, `slug`, `fullSlug`, `postalCodeMain` |
| `postal_codes` | `subdistrictId`, `postalCode` (5 digits), `isMain` |

Combined records, in order:

```text
fullSlug, provinceId, province, provinceEn, districtId, district, districtEn,
tambonId, subdistrict, subdistrictEn, postalCode, postalCodeMain, postalCodeAll,
provinceFull, provinceFullEn, districtFull, districtFullEn,
subdistrictFull, subdistrictFullEn, region, regionFourGroups, regionTourism,
regionMetropolitan, provinceSlug, districtSlug, subdistrictSlug
```

Join on `id`, never on `slug`: district and subdistrict slugs can repeat. `fullSlug` is unique per subdistrict. `postalCodeAll` is an array in JSON and YAML and `|` separated elsewhere. CSV files are UTF-8 without a byte order mark; use the xlsx files for Excel.

## Updating from ThepExcel

Building requires Node.js 22.13 or newer.

```bash
npm ci
npm run update -- --check   # report only
npm run update              # download, validate, rebuild dist/
npm test
```

`update` refuses a broken or truncated workbook and leaves the current files untouched. A monthly GitHub Actions job opens an issue when the source data changes.

## CLI

```bash
npm run extract         # sources/thai-postal-codes.xlsx to dist/thai-postal-codes.json
npm run build:outputs   # every format from that JSON
npm run wizard          # interactive
```

`extract` options: `--source`, `--table`, `--output-dir`, `--slug-style` (`slug-case`, `snake_case`, `camelCase`, `PascalCase`, `UPPER_UNDERSCORE_CASE`, `lowercase`, `UPPERCASE`).

`build` options:

- `--format <list...>`: `json jsonl csv txt yaml xml tree xlsx sqlite parquet postgresql mysql mssql mongodb`
- `--db-layout combined|relational|both`
- `--table <name>`, `--table-provinces`, `--table-districts`, `--table-subdistricts`, `--table-postal-codes`
- `--column-id`, `--column-province`, `--column-province-en`, `--column-district`, `--column-district-en`, `--column-subdistrict`, `--column-subdistrict-en`, `--column-postal-code` (combined table; `id` is `full_slug`)
- `--drop-table`, `--no-create-table`, `--no-insert-rows`
- `--mongo-collection <name>`, `--output-dir <dir>`

Build into a separate directory to leave `dist/` untouched:

```bash
npm run extract -- --output-dir custom
node src/cli.js build --output-dir custom --format postgresql --db-layout relational --table-provinces geo_provinces --drop-table
```

`build` removes the files it generated earlier before writing, and always keeps `thai-postal-codes.json`.

## Development

| Command | Checks | Needs |
| --- | --- | --- |
| `npm test` | unit tests | Node.js |
| `npm run verify:dist` | `dist/` matches the workbook | Node.js |
| `npm run verify:formats` | third-party readers agree on every file | `pip install -r scripts/requirements.txt` |
| `npm run verify:databases` | import into PostgreSQL, MySQL, MariaDB, SQL Server, MongoDB | Docker |
| `npm run verify:package` | pack, install, and consume the npm package (`-- --docker` for Node 20, 22, 24) | Node.js |

Do not edit `dist/` by hand. See [CHANGELOG.md](CHANGELOG.md).

## License

Code is MIT. Data comes from [ThepExcel](https://www.thepexcel.com/thailand-tambon-database/); please credit it when redistributing.

Developed by NakornCode.
