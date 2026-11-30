# Thai Geo DB

ฐานข้อมูลจังหวัดประเทศไทย อำเภอ ตำบล และรหัสไปรษณีย์ พร้อมรหัสจังหวัด/อำเภอ/ตำบลตามกรมการปกครอง (DOPA) และข้อมูลภูมิภาค export ได้เป็น JSON, CSV, YAML, SQL, MongoDB และ plain text นำไปใช้ในเว็บ แอป API backend ระบบค้นหาที่อยู่ ระบบสมาชิก ระบบจัดส่ง หรือ seed database เริ่มต้นของโปรเจกต์

โปรเจกต์นี้ช่วยแปลงไฟล์ Excel ต้นทางของข้อมูลภูมิศาสตร์ไทยให้เป็น format ที่นำไปใช้งานต่อได้ง่าย ทั้งแบบรวม table เดียวและแบบ relational แยกเป็น `provinces`, `districts`, `subdistricts`, และ `postal_codes`

English README: [README.en.md](README.en.md)

## เหมาะสำหรับค้นหาและใช้งานเรื่อง

- ฐานข้อมูลจังหวัดประเทศไทย
- ฐานข้อมูลจังหวัด อำเภอ ตำบล
- ฐานข้อมูลรหัสไปรษณีย์ไทย
- รหัสจังหวัด อำเภอ ตำบล ตามกรมการปกครอง (DOPA code)
- ฐานข้อมูลภูมิภาคจังหวัด ภาคกลาง ภาคเหนือ ภาคใต้ ภาคตะวันออก ภาคตะวันตก ภาคตะวันออกเฉียงเหนือ
- รายชื่อจังหวัด อำเภอ ตำบล ภาษาไทยและภาษาอังกฤษ
- Thai province district subdistrict database
- Thailand postal code database
- seed data จังหวัด อำเภอ ตำบล สำหรับ PostgreSQL, MySQL, MongoDB
- JSON / CSV / YAML รายชื่อจังหวัดไทย

## ข้อมูลที่มี

แต่ละ record หลักประกอบด้วย:

- จังหวัด ภาษาไทยและภาษาอังกฤษ
- อำเภอ/เขต ภาษาไทยและภาษาอังกฤษ
- ตำบล/แขวง ภาษาไทยและภาษาอังกฤษ
- รหัสไปรษณีย์
- รหัสจังหวัด อำเภอ และตำบลตามกรมการปกครอง (DOPA)
- ภูมิภาค ได้แก่ ภูมิภาคอย่างเป็นทางการ ภูมิภาคแบบสี่ภูมิภาค ภูมิภาคการท่องเที่ยว และกรุงเทพปริมณฑล/ต่างจังหวัด
- slug ของจังหวัด อำเภอ และตำบล

ตัวอย่าง canonical JSON:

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

ลำดับคีย์ของ canonical record คือ `id`, `provinceId`, `province`, `provinceEn`, `districtId`, `district`, `districtEn`, `subdistrictId`, `subdistrict`, `subdistrictEn`, `postalCode`, `region`, `regionGroup`, `tourismRegion`, `bangkokMetropolitan`, `provinceSlug`, `districtSlug`, `subdistrictSlug`

รหัสไปรษณีย์เก็บเป็น string เสมอ และชื่อภาษาไทย/อังกฤษจะคงตามต้นฉบับ ยกเว้นการ normalize whitespace

รหัสจังหวัด (2 หลัก) รหัสอำเภอ (4 หลัก) และรหัสตำบล (6 หลัก) เป็น number ที่ดึงมาจากชีต `ThepExcelTambon` ในไฟล์ต้นฉบับ โดย join กับชีต postal code ด้วย `TambonID` ระบบไม่เดารหัสเอง: ถ้าต้นฉบับไม่มีรหัสของแถวนั้น ค่าจะเป็น `null` ไม่ใช่เลขรันหรือรหัสที่ใกล้เคียงที่สุด

ไฟล์ combined CSV มีคีย์ชุดเดียวกันแต่เรียงต่างจากตัวอย่างนี้ คือ `postalCode` อยู่หลังคอลัมน์ภูมิภาค ส่วน combined JSONL ใช้ลำดับคีย์ตาม canonical ข้างบนทุกตัว

## รหัส DOPA และ breaking change จาก 0.1.0

ตั้งแต่ 2.0.0 ค่า `id` ของ output แบบ relational คือรหัส DOPA จากต้นฉบับ ไม่ใช่เลขรัน 1, 2, 3 ที่เคยสร้างขึ้นมาเอง

```json
{ "id": 81, "name": "กระบี่", "nameEn": "Krabi", "slug": "krabi", "region": "ภาคใต้", "regionGroup": "ภาคใต้", "tourismRegion": "ภาคใต้" }
```

- `provinces.id` = รหัสจังหวัด และเพิ่มคอลัมน์ `region`, `regionGroup`, `tourismRegion`
- `districts.id` = รหัสอำเภอ, `districts.provinceId` = รหัสจังหวัด
- `subdistricts.id` = รหัสตำบล, `subdistricts.districtId` = รหัสอำเภอ
- `postal-codes` ยังมีคอลัมน์ชุดเดิม คือ `id` เป็นเลขรันของตารางกลาง และ `subdistrictId` ที่ชี้ไปที่ `subdistricts.id` ค่าของ `subdistrictId` จึงเปลี่ยนตามเป็นรหัสตำบลด้วย

ถ้าโค้ดเดิมของคุณเก็บ `provinces.id` ไว้แล้วคาดว่าจะเป็น 1..77 หรือ join ด้วย `subdistrictId` แบบเลขรัน ให้ถือว่านี่คือ breaking change ต้อง map ข้อมูลเดิมใหม่ก่อนใช้งาน

ค่า `id` ของ canonical record ยังเป็นเลขรันตามลำดับใน output เดียวกัน ไม่ใช่รหัส DOPA เพราะตำบลหนึ่งแห่งมีหลายรหัสไปรษณีย์ได้ ไฟล์ตัวอย่างที่ commit ไว้ใน `sources/` ให้ 7,537 records

## Output ที่สร้างได้

ไฟล์แบบรวม:

- `dist/thai-postal-codes.json`
- `dist/thai-postal-codes.jsonl`
- `dist/thai-postal-codes.csv`
- `dist/thai-postal-codes.txt`
  - ไฟล์นี้เป็นรายการ 4 คอลัมน์คั่นด้วย tab คือ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์ ไม่มีหัวตาราง ไม่มีรหัส DOPA และไม่มีข้อมูลภูมิภาค ข้อมูลที่มีรหัสและภูมิภาคอยู่ใน JSON (รวม `.jsonl`), CSV, YAML, SQL และ MongoDB
- `dist/thai-postal-codes.yaml`

ไฟล์แบบแยก entity:

- `dist/relational/provinces.*`
- `dist/relational/districts.*`
- `dist/relational/subdistricts.*`
- `dist/relational/postal-codes.*`

Database seed:

- `dist/sql/postgresql.sql`
- `dist/sql/postgresql-relational.sql`
- `dist/sql/mysql.sql`
- `dist/sql/mysql-relational.sql`
- `dist/mongodb/thai-postal-codes.mongodb.js`
- `dist/mongodb/thai-postal-codes.relational.mongodb.js`

ทุกครั้งที่ใช้ `build` ระบบจะล้าง output directory เดิมก่อนสร้างไฟล์ใหม่ เพื่อไม่ให้มีไฟล์เก่าค้างอยู่ใน `dist/`

## แหล่งข้อมูลและเครดิตข้อมูล

ข้อมูลตั้งต้นนำมาจาก ThepExcel: [ฐานข้อมูลตำบล อำเภอ จังหวัด รหัสไปรษณีย์ ของประเทศไทย V3](https://www.thepexcel.com/thailand-tambon-database/)

ไฟล์ Excel ตัวอย่างจาก ThepExcel:

```text
https://github.com/ThepExcel/download/blob/master/ThepExcel-Thailand-Tambon.xlsx
```

โปรเจกต์นี้เป็นเครื่องมือแปลง format เพื่อให้นำข้อมูลไปใช้ต่อได้ง่ายขึ้น ไม่ใช่แหล่งข้อมูลราชการหรือ official government database โปรดตรวจสอบความถูกต้องกับแหล่งข้อมูลที่เหมาะสมก่อนใช้ในงานสำคัญ

## ติดตั้ง

```bash
npm install
```

วางไฟล์ต้นฉบับไว้ที่:

```text
sources/thai-postal-codes.xlsx
```

## Extract จาก XLSX

```bash
npm run extract
```

หรือระบุ path เอง:

```bash
npx thai-geo-db extract --source sources/thai-postal-codes.xlsx --table "รหัสไปรษณีย์"
```

Extractor จะอ่าน table/worksheet `รหัสไปรษณีย์` และอ่านชีต `TambonDatabase` (table `ThepExcelTambon`) เพิ่มเพื่อ join ชื่อภาษาอังกฤษ รหัส DOPA ของจังหวัด/อำเภอ/ตำบล และค่าภูมิภาคทั้งสี่คอลัมน์ผ่าน `TambonID`

## Build Output ทั้งหมด

```bash
npm run build:outputs
```

หรือเลือกเฉพาะ format:

```bash
npx thai-geo-db build --format json csv yaml
npx thai-geo-db build --format postgresql mysql mongodb
```

## Slug Style

ค่า default คือ `slug-case` โดยใช้ชื่อภาษาอังกฤษก่อน ถ้าไม่มีจึง fallback เป็นภาษาไทย

slug มาจากชื่อและไม่ unique: อำเภอ `1413` บางซ้าย กับ `1404` บางไทร ได้ slug `bang-sai` เหมือนกัน และตำบล `500911` แม่ข่า กับ `500910` แม่คะ ได้ slug `mae-kha` เหมือนกัน เวลา join ให้ใช้รหัส DOPA ไม่ใช้ slug

เลือก style ได้:

```bash
npx thai-geo-db extract --slug-style slug-case
npx thai-geo-db extract --slug-style snake_case
npx thai-geo-db extract --slug-style camelCase
npx thai-geo-db extract --slug-style PascalCase
npx thai-geo-db extract --slug-style UPPER_UNDERSCORE_CASE
npx thai-geo-db extract --slug-style lowercase
npx thai-geo-db extract --slug-style UPPERCASE
```

## Interactive CLI

```bash
npm run wizard
```

Wizard ใช้เลือก output format, output directory, slug style, SQL table name, SQL column name, relational table/collection name และตัวเลือก SQL เช่น `DROP TABLE`, `CREATE TABLE`, และ `INSERT`

## DB Output Layout

ค่า default ของ DB output คือ `both` เพื่อสร้างทั้งแบบรวม table เดียวและแบบ relational

```bash
npx thai-geo-db build --format postgresql --db-layout both
npx thai-geo-db build --format postgresql --db-layout combined
npx thai-geo-db build --format postgresql --db-layout relational
```

แบบรวม table เดียว:

- `thai_postal_codes`

แบบ relational:

- `provinces` (id คือรหัสจังหวัด DOPA พร้อม `region`, `region_group`, `tourism_region`)
- `districts` (id คือรหัสอำเภอ, `province_id` คือรหัสจังหวัด)
- `subdistricts` (id คือรหัสตำบล, `district_id` คือรหัสอำเภอ)
- `postal_codes` (id เป็นเลขรันของตารางกลาง, `subdistrict_id` คือรหัสตำบล)

แถวของ relational ใช้รหัส DOPA เป็นตัวตน ไม่ใช้ชื่อภาษาไทย: `provinces` รวมแถวด้วย `provinceId`, `districts` ด้วย `districtId` และ `subdistricts` ด้วย `subdistrictId` สองหน่วยงานที่ชื่อซ้ำกันจึงยังเป็นสองแถว ไฟล์ SQL ยังคง unique ของชื่อไว้ (`provinces.name` และหนึ่งชื่อต่อหนึ่งพ่อใน `districts` กับ `subdistricts`) ชื่อซ้ำในพ่อเดียวกันจึงถูก reject ตอน load และถือเป็นข้อมูลต้นทางที่ต้องแก้ที่ต้นทาง ส่วน record ที่ขาดรหัสใดรหัสหนึ่งในสามรหัสจะไม่มีคีย์ในโมเดลนี้ จึงไม่ถูกใส่ใน output relational ทั้งสี่แบบ ขณะที่ไฟล์ combined ยังมีทุก record ไฟล์ relational จึงมีจำนวนแถวน้อยกว่า combined ได้ เมื่อมี record ที่ถูกตัดออก `build` จะเขียน warning หนึ่งบรรทัดทาง stderr เช่น

```text
thai-geo-db: warning: excluded 2 records with a missing province, district or subdistrict code from the relational outputs; they appear only in the combined files.
```

## ปรับชื่อ Table และ Column

ตัวอย่างเปลี่ยนชื่อ table/column สำหรับ output แบบรวม:

```bash
npx thai-geo-db build \
  --format postgresql \
  --table locations \
  --column-postal-code zip_code
```

ตัวอย่างเปลี่ยนชื่อ relational table หรือ MongoDB collection:

```bash
npx thai-geo-db build \
  --format postgresql mongodb \
  --db-layout relational \
  --table-provinces geo_provinces \
  --table-districts geo_districts \
  --table-subdistricts geo_subdistricts \
  --table-postal-codes geo_postal_codes
```

ค่า default ของ combined SQL:

- Table: `thai_postal_codes`
- Columns เรียงตามลำดับ: `id`, `province`, `province_en`, `district`, `district_en`, `subdistrict`, `subdistrict_en`, `province_id`, `district_id`, `subdistrict_id`, `region`, `region_group`, `tourism_region`, `bangkok_metropolitan`, `postal_code`
- ไฟล์ CSV แบบ combined จะมี `provinceSlug`, `districtSlug`, `subdistrictSlug` ต่อท้ายหลัง `postal_code` ส่วน JSONL เรียงคีย์ตาม canonical และ SQL ไม่มีคอลัมน์ slug

## Development

```bash
npm test
```

ห้ามแก้ไฟล์ใน `dist/` ด้วยมือ ให้แก้ logic ใน `src/` แล้ว generate ใหม่

## License

MIT

## Credit

โค้ดชุดนี้พัฒนาโดย NakornCode โดยใช้ GPT-5.5 ช่วย generate และปรับปรุง code
