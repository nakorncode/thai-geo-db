# Thai Geo DB

ฐานข้อมูลจังหวัด อำเภอ ตำบล และรหัสไปรษณีย์ของประเทศไทย สำหรับทำฟอร์มที่อยู่ จับคู่ข้อมูลพื้นที่ หรือ seed ฐานข้อมูลของโปรเจกต์ ดาวน์โหลดไฟล์ไปใช้ได้เลย ไม่ต้องติดตั้งอะไร

- 77 จังหวัด, 928 อำเภอ/เขต, 7,436 ตำบล/แขวง, 7,537 คู่ตำบลกับรหัสไปรษณีย์
- ชื่อภาษาไทยและอังกฤษ ทั้งแบบสั้นและแบบเต็ม พร้อมภูมิภาค 4 แบบ
- ใช้รหัสกรมการปกครอง (DOPA) เป็นตัวระบุ จึงไม่เปลี่ยนเมื่อข้อมูลอัปเดต
- มีทั้ง JSON, CSV, Excel, SQL, SQLite, MongoDB, YAML, XML, Parquet และ TXT

English: [README.en.md](README.en.md)

ข้อมูลมาจาก [ThepExcel](https://www.thepexcel.com/thailand-tambon-database/) โปรเจกต์นี้**ไม่ใช่ฐานข้อมูลของหน่วยงานราชการ** โปรดตรวจสอบกับแหล่งข้อมูลทางการก่อนใช้ในงานสำคัญ

## ดาวน์โหลด

คลิกที่ลิงก์ในตารางแล้วกด **Download raw file** บน GitHub

### แยกตามระดับ

| ข้อมูล | JSON | CSV | Excel | SQL (PostgreSQL / MySQL / SQL Server) |
| --- | --- | --- | --- | --- |
| จังหวัด | [json](dist/relational/provinces.json) | [csv](dist/relational/provinces.csv) | [xlsx](dist/relational/provinces.xlsx) | [pg](dist/sql/postgresql/provinces.sql) / [mysql](dist/sql/mysql/provinces.sql) / [mssql](dist/sql/mssql/provinces.sql) |
| อำเภอ/เขต | [json](dist/relational/districts.json) | [csv](dist/relational/districts.csv) | [xlsx](dist/relational/districts.xlsx) | [pg](dist/sql/postgresql/districts.sql) / [mysql](dist/sql/mysql/districts.sql) / [mssql](dist/sql/mssql/districts.sql) |
| ตำบล/แขวง | [json](dist/relational/subdistricts.json) | [csv](dist/relational/subdistricts.csv) | [xlsx](dist/relational/subdistricts.xlsx) | [pg](dist/sql/postgresql/subdistricts.sql) / [mysql](dist/sql/mysql/subdistricts.sql) / [mssql](dist/sql/mssql/subdistricts.sql) |
| รหัสไปรษณีย์ | [json](dist/relational/postal-codes.json) | [csv](dist/relational/postal-codes.csv) | [xlsx](dist/relational/postal-codes.xlsx) | [pg](dist/sql/postgresql/postal-codes.sql) / [mysql](dist/sql/mysql/postal-codes.sql) / [mssql](dist/sql/mssql/postal-codes.sql) |

โฟลเดอร์ [dist/relational/](dist/relational/) ยังมี `.jsonl`, `.yaml`, `.xml`, `.parquet` และ `.txt` (คั่นด้วย tab) ของทุกระดับ

### ทุกระดับพร้อมความสัมพันธ์ (foreign key)

| ใช้กับ | ไฟล์ |
| --- | --- |
| PostgreSQL | [postgresql-relational.sql](dist/sql/postgresql-relational.sql) |
| MySQL / MariaDB | [mysql-relational.sql](dist/sql/mysql-relational.sql) |
| SQL Server | [mssql-relational.sql](dist/sql/mssql-relational.sql) |
| MongoDB | [thai-postal-codes.relational.mongodb.js](dist/mongodb/thai-postal-codes.relational.mongodb.js) |
| SQLite | [thai-postal-codes.sqlite](dist/thai-postal-codes.sqlite) |
| Excel (แยกชีต) | [thai-postal-codes.xlsx](dist/thai-postal-codes.xlsx) |

### ตารางเดียวรวมทุกอย่าง

หนึ่งแถวคือหนึ่งตำบลกับหนึ่งรหัสไปรษณีย์ ไม่ต้อง join

[JSON](dist/thai-postal-codes.json) · [JSONL](dist/thai-postal-codes.jsonl) · [CSV](dist/thai-postal-codes.csv) · [Excel](dist/thai-postal-codes.xlsx) · [YAML](dist/thai-postal-codes.yaml) · [XML](dist/thai-postal-codes.xml) · [Parquet](dist/thai-postal-codes.parquet) · [TXT](dist/thai-postal-codes.txt) · [PostgreSQL](dist/sql/postgresql.sql) · [MySQL](dist/sql/mysql.sql) · [SQL Server](dist/sql/mssql.sql) · [MongoDB](dist/mongodb/thai-postal-codes.mongodb.js)

### แบบซ้อนชั้น สำหรับ dropdown ที่อยู่

จังหวัด > อำเภอ > ตำบล > รหัสไปรษณีย์: [tree.json](dist/thai-postal-codes.tree.json) หรือแบบย่อขนาด [tree.min.json](dist/thai-postal-codes.tree.min.json)

### ลิงก์ตรง

```text
https://raw.githubusercontent.com/nakorncode/thai-geo-db/main/dist/relational/provinces.json
https://cdn.jsdelivr.net/gh/nakorncode/thai-geo-db@main/dist/relational/provinces.json
```

jsDelivr ไม่ให้บริการไฟล์ `.xlsx` ให้ใช้ลิงก์ `raw.githubusercontent.com` สำหรับไฟล์ Excel

`main` คือข้อมูลล่าสุดเสมอ ถ้าใช้ใน production ให้เปลี่ยน `main` เป็น tag ของ [release](https://github.com/nakorncode/thai-geo-db/releases) หรือ commit hash เพื่อไม่ให้ข้อมูลเปลี่ยนเองโดยไม่รู้ตัว

## ใช้ผ่าน npm

```bash
npm install @nakorncode/thai-geo-db
```

ต้องใช้เวอร์ชันที่ใหม่กว่า 2.0.0 (2.0.0 มีแต่ CLI ไม่มีข้อมูล) แพ็กเกจไม่มี dependency ใช้ได้กับ Node.js 20.10 ขึ้นไป TypeScript และ bundler เช่น Vite หรือ webpack

```js
import {
  provinces,
  getDistricts,
  getSubdistricts,
  getPostalCodes,
  findByPostalCode
} from '@nakorncode/thai-geo-db';

getDistricts('50');          // อำเภอทั้งหมดของจังหวัดเชียงใหม่
getSubdistricts('5001');     // ตำบลทั้งหมดของอำเภอเมืองเชียงใหม่
getPostalCodes('500101');    // ['50200']

// ค้นจากรหัสไปรษณีย์ ได้ตำบล อำเภอ จังหวัดกลับมา
for (const { subdistrict, district, province } of findByPostalCode('50200')) {
  console.log(subdistrict.name, district.name, province.name);
}
```

ฟังก์ชันอื่น: `getProvince`, `getDistrict`, `getSubdistrict` และข้อมูลดิบ `districts`, `subdistricts`, `postalCodes`

ถ้าต้องการเฉพาะไฟล์ import ตรงได้:

```js
import provinces from '@nakorncode/thai-geo-db/provinces.json' with { type: 'json' };
import tree from '@nakorncode/thai-geo-db/tree.json' with { type: 'json' };
```

ไฟล์ที่มีให้: `provinces.json`, `districts.json`, `subdistricts.json`, `postal-codes.json`, `records.json`, `tree.json`

## นำเข้าฐานข้อมูล

```bash
# PostgreSQL
psql -d mydb -v ON_ERROR_STOP=1 -f dist/sql/postgresql-relational.sql

# MySQL / MariaDB
mysql --default-character-set=utf8mb4 mydb < dist/sql/mysql-relational.sql

# SQL Server
sqlcmd -S localhost -d mydb -b -i dist/sql/mssql-relational.sql

# MongoDB
mongosh mydb dist/mongodb/thai-postal-codes.relational.mongodb.js
```

- ทุกไฟล์สร้างตารางและใส่ข้อมูลให้ ไม่ลบตารางเดิม ถ้ามีตารางชื่อเดียวกันและมีข้อมูลอยู่แล้ว การ import จะ error
- ไฟล์ใน `dist/sql/<ฐานข้อมูล>/` เป็นตารางเดียวและไม่มี foreign key จึง import แยกทีละระดับได้
- คอลัมน์ภูมิภาค ชื่อภาษาไทย และ index ของ `postal_code` มีให้ครบ

## โครงสร้างข้อมูล

รหัสทุกชนิดเป็น **string** ทุก format ชื่อ field ในไฟล์ JSON, CSV, Excel, YAML, XML เป็น camelCase ส่วน SQL, SQLite และ Parquet เป็น snake_case (`nameEn` คือ `name_en`)

| ตาราง | field |
| --- | --- |
| `provinces` | `id` (2 หลัก), `name`, `nameEn`, `slug`, `region`, `regionFourGroups`, `regionTourism`, `regionMetropolitan` |
| `districts` | `id` (4 หลัก), `provinceId`, `name`, `nameEn`, `nameFull`, `nameFullEn`, `slug` |
| `subdistricts` | `id` (6 หลัก), `districtId`, `provinceId`, `name`, `nameEn`, `nameFull`, `nameFullEn`, `slug`, `fullSlug`, `postalCodeMain` |
| `postal_codes` | `subdistrictId`, `postalCode` (5 หลัก), `isMain` |

- ตำบลหนึ่งมีหลายรหัสไปรษณีย์ได้ (`isMain` บอกรหัสหลัก) และรหัสไปรษณีย์หนึ่งครอบคลุมได้หลายตำบล
- `name` คือชื่อสั้น เช่น `เมืองเชียงใหม่` ส่วน `nameFull` มีคำนำหน้า เช่น `อำเภอเมืองเชียงใหม่`
- **join ด้วย `id` อย่าใช้ `slug`** เพราะ slug ของอำเภอหรือตำบลซ้ำกันได้ ถ้าต้องการค่าที่ไม่ซ้ำสำหรับ URL ให้ใช้ `fullSlug`

ตารางรวม (`thai-postal-codes.*`) มี field เหล่านี้ตามลำดับ:

```text
fullSlug, provinceId, province, provinceEn, districtId, district, districtEn,
tambonId, subdistrict, subdistrictEn, postalCode, postalCodeMain, postalCodeAll,
provinceFull, provinceFullEn, districtFull, districtFullEn,
subdistrictFull, subdistrictFullEn, region, regionFourGroups, regionTourism,
regionMetropolitan, provinceSlug, districtSlug, subdistrictSlug
```

`postalCodeAll` เป็น array ใน JSON และ YAML ส่วน format อื่นคั่นด้วย `|`

ไฟล์ CSV เป็น UTF-8 ไม่มี BOM ถ้าจะเปิดด้วย Excel ให้ใช้ไฟล์ `.xlsx` แทน ภาษาไทยจะไม่เพี้ยนและรหัสไม่ถูกแปลงเป็นตัวเลข

## อัปเดตข้อมูลจาก ThepExcel

ต้องใช้ Node.js 22.13 ขึ้นไป

```bash
npm ci
npm run update -- --check   # ดูว่าต้นฉบับเปลี่ยนหรือไม่ โดยยังไม่เขียนไฟล์
npm run update              # ดาวน์โหลด ตรวจ แล้วสร้าง dist/ ใหม่ทั้งหมด
npm test
```

คำสั่ง `update` ดาวน์โหลด workbook ล่าสุดจาก [ThepExcel บน GitHub](https://github.com/ThepExcel/download/blob/master/ThepExcel-Thailand-Tambon.xlsx) รายงานแถวที่เพิ่ม หาย หรือเปลี่ยน และไม่แตะไฟล์เดิมถ้า workbook ใหม่เสียหรือข้อมูลหายผิดปกติ repo นี้มี GitHub Actions ตรวจต้นฉบับทุกเดือนและเปิด issue เมื่อข้อมูลเปลี่ยน

## สร้างไฟล์แบบกำหนดเอง

```bash
npm run extract            # sources/thai-postal-codes.xlsx -> dist/thai-postal-codes.json
npm run build:outputs      # สร้างทุก format จาก JSON
npm run wizard             # ถามทีละตัวเลือก
```

ตัวเลือกของ `extract`:

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--source <path>` | ไฟล์ Excel ต้นทาง |
| `--table <name>` | ชื่อ table ใน Excel (ค่าเริ่มต้น `รหัสไปรษณีย์`) |
| `--slug-style <style>` | `slug-case` (ค่าเริ่มต้น), `snake_case`, `camelCase`, `PascalCase`, `UPPER_UNDERSCORE_CASE`, `lowercase`, `UPPERCASE` |
| `--output-dir <dir>` | โฟลเดอร์ปลายทาง |

ตัวเลือกของ `build`:

| ตัวเลือก | ความหมาย |
| --- | --- |
| `--format <list...>` | `json jsonl csv txt yaml xml tree xlsx sqlite parquet postgresql mysql mssql mongodb` |
| `--db-layout <layout>` | `combined`, `relational` หรือ `both` |
| `--table <name>` | ชื่อตารางรวม |
| `--table-provinces`, `--table-districts`, `--table-subdistricts`, `--table-postal-codes` | ชื่อตารางหรือ collection แบบ relational |
| `--column-id`, `--column-province`, `--column-province-en`, `--column-district`, `--column-district-en`, `--column-subdistrict`, `--column-subdistrict-en`, `--column-postal-code` | ชื่อคอลัมน์ของตารางรวม (`id` คือ `full_slug`) |
| `--drop-table`, `--no-create-table`, `--no-insert-rows` | ควบคุมคำสั่ง SQL |
| `--mongo-collection <name>` | ชื่อ collection ของตารางรวม |
| `--output-dir <dir>` | โฟลเดอร์ที่มี `thai-postal-codes.json` |

ตัวอย่าง (สร้างลงโฟลเดอร์ `custom/` เพื่อไม่ให้ทับไฟล์ใน `dist/`):

```bash
npm run extract -- --output-dir custom
node src/cli.js build --output-dir custom --format postgresql --db-layout relational --table-provinces geo_provinces --drop-table
```

`build` จะลบไฟล์ที่ตัวเองสร้างไว้ก่อนสร้างใหม่ เมื่อเลือกบาง format ไฟล์ format อื่นจะหายไป ส่วน `thai-postal-codes.json` คงอยู่เสมอ

## สำหรับผู้พัฒนา

| คำสั่ง | ตรวจอะไร | ต้องมี |
| --- | --- | --- |
| `npm test` | unit test | Node.js |
| `npm run verify:dist` | `dist/` ตรงกับ workbook | Node.js |
| `npm run verify:formats` | อ่านทุกไฟล์ด้วย library ภายนอกแล้วเทียบกัน | `pip install -r scripts/requirements.txt` |
| `npm run verify:databases` | import เข้า PostgreSQL, MySQL, MariaDB, SQL Server, MongoDB จริง | Docker |
| `npm run verify:package` | pack แล้วติดตั้งใช้แบบผู้ใช้จริง (`-- --docker` ทดสอบ Node 20, 22, 24) | Node.js |

CI รันทุกข้อข้างต้นกับทุก pull request ห้ามแก้ไฟล์ใน `dist/` ด้วยมือ ให้แก้ใน `src/` แล้ว generate ใหม่

ดูการเปลี่ยนแปลงระหว่างเวอร์ชันที่ [CHANGELOG.md](CHANGELOG.md)

## License

โค้ดเป็น MIT ข้อมูลมาจาก [ThepExcel](https://www.thepexcel.com/thailand-tambon-database/) กรุณาให้เครดิตเมื่อนำข้อมูลไปเผยแพร่ต่อ

พัฒนาโดย NakornCode
