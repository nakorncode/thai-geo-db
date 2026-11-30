import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { generateOutputs, toMongodb, toMongodbRelational, toMysql, toMysqlRelational, toPostgresql, toPostgresqlRelational, toRelationalData } from '../src/generate.js';
import { normalizeCode } from '../src/normalize.js';

// Fixtures follow the 2.0 canonical key order and carry DOPA codes so the
// relational ids can be checked against them. The Thai values are illustrative;
// the raw workbook is the source of truth for real data.
const records = [
  {
    id: 1,
    provinceId: 10,
    province: "กรุงเทพ'มหานคร",
    provinceEn: 'Bangkok',
    districtId: 1001,
    district: 'พระนคร',
    districtEn: 'Phra Nakhon',
    subdistrictId: 100101,
    subdistrict: 'พระบรมมหาราชวัง',
    subdistrictEn: 'Phra Borom Maha Ratchawang',
    postalCode: '10200',
    region: 'ภาคกลาง',
    regionGroup: 'ภาคกลาง',
    tourismRegion: 'ภาคกลาง',
    bangkokMetropolitan: 'กรุงเทพมหานคร',
    provinceSlug: 'กรุงเทพ-มหานคร',
    districtSlug: 'พระนคร',
    subdistrictSlug: 'พระบรมมหาราชวัง'
  },
  {
    id: 2,
    provinceId: 10,
    province: "กรุงเทพ'มหานคร",
    provinceEn: 'Bangkok',
    districtId: 1001,
    district: 'พระนคร',
    districtEn: 'Phra Nakhon',
    subdistrictId: 100105,
    subdistrict: 'ศาลเจ้าพ่อเสือ',
    subdistrictEn: 'San Chao Pho Suea',
    postalCode: '10200',
    region: 'ภาคกลาง',
    regionGroup: 'ภาคกลาง',
    tourismRegion: 'ภาคกลาง',
    bangkokMetropolitan: 'กรุงเทพมหานคร',
    provinceSlug: 'กรุงเทพ-มหานคร',
    districtSlug: 'พระนคร',
    subdistrictSlug: 'ศาลเจ้าพ่อเสือ'
  },
  {
    id: 3,
    provinceId: 50,
    province: 'เชียงใหม่',
    provinceEn: 'Chiang Mai',
    districtId: 5001,
    district: 'เมืองเชียงใหม่',
    districtEn: 'Mueang Chiang Mai',
    subdistrictId: 500101,
    subdistrict: 'ศรีภูมิ',
    subdistrictEn: 'Si Phum',
    postalCode: '50200',
    region: 'ภาคเหนือ',
    regionGroup: 'ภาคเหนือ',
    tourismRegion: 'ภาคเหนือ',
    bangkokMetropolitan: 'ต่างจังหวัด',
    provinceSlug: 'เชียงใหม่',
    districtSlug: 'เมืองเชียงใหม่',
    subdistrictSlug: 'ศรีภูมิ'
  },
  {
    id: 4,
    provinceId: 63,
    province: 'ตาก',
    provinceEn: 'Tak',
    districtId: 6301,
    district: 'เมืองตาก',
    districtEn: 'Mueang Tak',
    subdistrictId: 630101,
    subdistrict: 'ระแหง',
    subdistrictEn: 'Rahaeng',
    postalCode: '63000',
    region: 'ภาคตะวันตก',
    regionGroup: 'ภาคเหนือ',
    tourismRegion: 'ภาคเหนือ',
    bangkokMetropolitan: 'ต่างจังหวัด',
    provinceSlug: 'ตาก',
    districtSlug: 'เมืองตาก',
    subdistrictSlug: 'ระแหง'
  }
];

test('generates core text formats', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));

  try {
    await generateOutputs(records, { outputDir: directory, formats: ['json', 'jsonl', 'csv', 'txt', 'yaml'] });

    assert.match(await readFile(path.join(directory, 'thai-postal-codes.json'), 'utf8'), /"postalCode": "10200"/);
    assert.match(await readFile(path.join(directory, 'thai-postal-codes.jsonl'), 'utf8'), /"region":"ภาคกลาง"/);
    assert.match(await readFile(path.join(directory, 'thai-postal-codes.csv'), 'utf8'), /^id,province,provinceEn,district/m);
    assert.match(await readFile(path.join(directory, 'thai-postal-codes.txt'), 'utf8'), /^พระบรมมหาราชวัง\tพระนคร\tกรุงเทพ'มหานคร\t10200/m);
    assert.match(await readFile(path.join(directory, 'thai-postal-codes.yaml'), 'utf8'), /postalCode: "10200"/);
    assert.match(await readFile(path.join(directory, 'relational', 'provinces.json'), 'utf8'), /"name": "เชียงใหม่"/);
    assert.strictEqual((await readFile(path.join(directory, 'relational', 'provinces.csv'), 'utf8')).split('\n')[0], 'id,name,nameEn,slug,region,regionGroup,tourismRegion');
    assert.match(await readFile(path.join(directory, 'relational', 'districts.csv'), 'utf8'), /^id,provinceId,name,nameEn,slug/m);
    assert.match(await readFile(path.join(directory, 'relational', 'subdistricts.txt'), 'utf8'), /^id\tdistrictId\tname\tnameEn\tslug/m);
    assert.match(await readFile(path.join(directory, 'relational', 'postal-codes.yaml'), 'utf8'), /postalCode: "50200"/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('generates configurable postgresql sql with escaped strings', () => {
  const sql = toPostgresql(records, {
    tableName: 'locations',
    columns: { postalCode: 'zip_code' },
    dropTable: true
  });

  assert.match(sql, /DROP TABLE IF EXISTS locations;/);
  assert.match(sql, /zip_code VARCHAR\(5\) NOT NULL/);
  assert.match(sql, /'กรุงเทพ''มหานคร'/);
});

test('builds relational data keyed on DOPA codes', () => {
  const data = toRelationalData(records);

  assert.strictEqual(data.provinces.length, 3);
  assert.strictEqual(data.districts.length, 3);
  assert.strictEqual(data.subdistricts.length, 4);
  assert.strictEqual(data.postalCodes.length, 4);

  assert.deepStrictEqual(data.provinces.map((row) => row.id), [10, 50, 63]);
  assert.deepStrictEqual(data.districts.map((row) => row.id), [1001, 5001, 6301]);
  assert.deepStrictEqual(data.subdistricts.map((row) => row.id), [100101, 100105, 500101, 630101]);
  assert.ok(data.subdistricts.some((row) => row.id === 100105));

  assert.deepStrictEqual(data.districts[0], { id: 1001, provinceId: 10, name: 'พระนคร', nameEn: 'Phra Nakhon', slug: 'พระนคร' });
  assert.deepStrictEqual(data.subdistricts[1], { id: 100105, districtId: 1001, name: 'ศาลเจ้าพ่อเสือ', nameEn: 'San Chao Pho Suea', slug: 'ศาลเจ้าพ่อเสือ' });
  assert.deepStrictEqual(data.postalCodes[0], { id: 1, subdistrictId: 100101, postalCode: '10200' });

  for (const row of [...data.provinces, ...data.districts, ...data.subdistricts, ...data.postalCodes]) {
    assert.strictEqual(typeof row.id, 'number');
  }
});

test('keeps numeric-string DOPA codes as numbers', () => {
  const data = toRelationalData([{ ...records[0], provinceId: '10', districtId: '1001', subdistrictId: '100105' }]);

  assert.strictEqual(data.provinces[0].id, 10);
  assert.strictEqual(data.districts[0].id, 1001);
  assert.strictEqual(data.subdistricts[0].id, 100105);
  assert.strictEqual(data.postalCodes[0].subdistrictId, 100105);
});

test('carries the three region fields on provinces rows', () => {
  const data = toRelationalData(records);

  assert.deepStrictEqual(data.provinces[0], {
    id: 10,
    name: "กรุงเทพ'มหานคร",
    nameEn: 'Bangkok',
    slug: 'กรุงเทพ-มหานคร',
    region: 'ภาคกลาง',
    regionGroup: 'ภาคกลาง',
    tourismRegion: 'ภาคกลาง'
  });
  assert.deepStrictEqual(data.provinces[2], {
    id: 63,
    name: 'ตาก',
    nameEn: 'Tak',
    slug: 'ตาก',
    region: 'ภาคตะวันตก',
    regionGroup: 'ภาคเหนือ',
    tourismRegion: 'ภาคเหนือ'
  });
});

test('excludes records missing a DOPA code from the relational model', () => {
  const data = toRelationalData([
    { ...records[0], provinceId: undefined, districtId: null, subdistrictId: '' },
    { ...records[2], provinceId: undefined },
    records[2]
  ]);

  assert.strictEqual(data.droppedRecords, 2);
  assert.deepStrictEqual(data.provinces.map((row) => row.id), [50]);
  assert.deepStrictEqual(data.districts.map((row) => row.id), [5001]);
  assert.deepStrictEqual(data.subdistricts.map((row) => row.id), [500101]);
  assert.deepStrictEqual(data.postalCodes, [{ id: 1, subdistrictId: 500101, postalCode: '50200' }]);
});

test('decides codes exactly like normalizeCode', () => {
  const inputs = ['0x51', '+81', '8e1', '  1001 ', '', null];

  assert.deepStrictEqual(inputs.map((input) => normalizeCode(input)), [null, null, null, 1001, null, null]);

  for (const input of inputs) {
    const expected = normalizeCode(input);
    const hostile = { ...records[0], provinceId: input, districtId: input, subdistrictId: input };
    const data = toRelationalData([hostile]);
    const rendered = expected === null ? 'NULL' : String(expected);

    if (expected === null) {
      assert.strictEqual(data.droppedRecords, 1);
      assert.deepStrictEqual([data.provinces, data.districts, data.subdistricts, data.postalCodes], [[], [], [], []]);
    } else {
      assert.strictEqual(data.droppedRecords, 0);
      assert.strictEqual(data.provinces[0].id, expected);
      assert.strictEqual(data.districts[0].id, expected);
      assert.strictEqual(data.subdistricts[0].id, expected);
      assert.strictEqual(data.postalCodes[0].subdistrictId, expected);
    }

    const sql = toPostgresql([hostile]);
    assert.match(sql, new RegExp(`, ${rendered}, ${rendered}, ${rendered}, 'ภาคกลาง'`));

    const script = toMongodbRelational([hostile]);
    if (expected === null) {
      assert.match(script, /db\.getCollection\("provinces"\)\.insertMany\(\[\]\);/);
    } else {
      assert.match(script, new RegExp(`"provinceId": ${rendered}`));
    }
  }
});

test('keys districts and subdistricts on the code, not the Thai name', () => {
  const siblingDistricts = toRelationalData([
    { ...records[0] },
    { ...records[0], districtId: 1002, subdistrictId: 100201, subdistrict: 'ตลาดยอด', subdistrictEn: 'Talat Yot', subdistrictSlug: 'ตลาดยอด' }
  ]);

  assert.strictEqual(siblingDistricts.droppedRecords, 0);
  assert.strictEqual(siblingDistricts.districts.length, 2);
  assert.deepStrictEqual(siblingDistricts.districts.map((row) => row.id), [1001, 1002]);
  assert.deepStrictEqual(siblingDistricts.districts.map((row) => row.name), ['พระนคร', 'พระนคร']);

  const siblingSubdistricts = toRelationalData([
    { ...records[0] },
    { ...records[0], subdistrictId: 100199 }
  ]);

  assert.strictEqual(siblingSubdistricts.districts.length, 1);
  assert.strictEqual(siblingSubdistricts.subdistricts.length, 2);
  assert.deepStrictEqual(siblingSubdistricts.subdistricts.map((row) => row.id), [100101, 100199]);
  assert.deepStrictEqual(siblingSubdistricts.subdistricts.map((row) => row.name), ['พระบรมมหาราชวัง', 'พระบรมมหาราชวัง']);
});

test('generates relational postgresql sql', () => {
  const sql = toPostgresqlRelational(records, { dropTable: true });

  assert.match(sql, /CREATE TABLE IF NOT EXISTS provinces/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS districts/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS subdistricts/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS postal_codes/);
  assert.match(sql, /name_en TEXT NOT NULL/);
  assert.match(sql, /  region TEXT,/);
  assert.match(sql, /  region_group TEXT,/);
  assert.match(sql, /  tourism_region TEXT/);
  assert.match(sql, /province_id INTEGER NOT NULL REFERENCES provinces\(id\)/);
  assert.match(sql, /INSERT INTO provinces \(id, name, name_en, slug, region, region_group, tourism_region\) VALUES/);
  assert.match(sql, /\(63, 'ตาก', 'Tak', 'ตาก', 'ภาคตะวันตก', 'ภาคเหนือ', 'ภาคเหนือ'\)/);
  assert.match(sql, /INSERT INTO subdistricts \(id, district_id, name, name_en, slug\) VALUES\n  \(100101, 1001, 'พระบรมมหาราชวัง'/);
  assert.match(sql, /\n  \(100105, 1001, 'ศาลเจ้าพ่อเสือ'/);
  assert.match(sql, /INSERT INTO postal_codes \(id, subdistrict_id, postal_code\) VALUES\n  \(1, 100101, '10200'\)/);
});

test('generates relational postgresql sql with custom table names', () => {
  const sql = toPostgresqlRelational(records, {
    relationalTables: {
      provinces: 'geo_provinces',
      districts: 'geo_districts',
      subdistricts: 'geo_subdistricts',
      postalCodes: 'geo_postal_codes'
    }
  });

  assert.match(sql, /CREATE TABLE IF NOT EXISTS geo_provinces/);
  assert.match(sql, /REFERENCES geo_provinces\(id\)/);
  assert.match(sql, /INSERT INTO geo_postal_codes \(id, subdistrict_id, postal_code\) VALUES/);
});

test('generates mysql sql with backtick identifiers', () => {
  const sql = toMysql(records, {
    tableName: 'thai locations',
    columns: { postalCode: 'zip code' }
  });

  assert.match(sql, /CREATE TABLE IF NOT EXISTS `thai locations`/);
  assert.match(sql, /`zip code` VARCHAR\(5\) NOT NULL/);
  assert.match(sql, /'กรุงเทพ''มหานคร'/);
});

test('generates relational mysql sql', () => {
  const sql = toMysqlRelational(records);

  assert.match(sql, /CREATE TABLE IF NOT EXISTS `provinces`/);
  assert.match(sql, /`region` TEXT,/);
  assert.match(sql, /`region_group` TEXT,/);
  assert.match(sql, /`tourism_region` TEXT,/);
  assert.match(sql, /CONSTRAINT `districts_province_id_fk`/);
  assert.match(sql, /INSERT INTO `provinces` \(`id`, `name`, `name_en`, `slug`, `region`, `region_group`, `tourism_region`\) VALUES/);
  assert.match(sql, /INSERT INTO `postal_codes` \(`id`, `subdistrict_id`, `postal_code`\) VALUES/);
});

test('writes the seven new columns into combined csv and sql', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));

  try {
    await generateOutputs(records, { outputDir: directory, formats: ['csv', 'postgresql', 'mysql'] });

    const csv = await readFile(path.join(directory, 'thai-postal-codes.csv'), 'utf8');
    assert.strictEqual(
      csv.split('\n')[0],
      'id,province,provinceEn,district,districtEn,subdistrict,subdistrictEn,provinceId,districtId,subdistrictId,region,regionGroup,tourismRegion,bangkokMetropolitan,postalCode,provinceSlug,districtSlug,subdistrictSlug'
    );
    assert.match(csv, /^1,กรุงเทพ'มหานคร,Bangkok,พระนคร,Phra Nakhon,พระบรมมหาราชวัง,Phra Borom Maha Ratchawang,10,1001,100101,ภาคกลาง,ภาคกลาง,ภาคกลาง,กรุงเทพมหานคร,10200,/m);

    const postgresql = await readFile(path.join(directory, 'sql', 'postgresql.sql'), 'utf8');
    assert.match(postgresql, /^INSERT INTO thai_postal_codes \(id, province, province_en, district, district_en, subdistrict, subdistrict_en, province_id, district_id, subdistrict_id, region, region_group, tourism_region, bangkok_metropolitan, postal_code\) VALUES$/m);
    assert.match(postgresql, /  province_id INTEGER,\n  district_id INTEGER,\n  subdistrict_id INTEGER,\n  region TEXT,\n  region_group TEXT,\n  tourism_region TEXT,\n  bangkok_metropolitan TEXT,\n  postal_code VARCHAR\(5\) NOT NULL/);
    assert.match(postgresql, /^  \(1, 'กรุงเทพ''มหานคร', 'Bangkok', 'พระนคร', 'Phra Nakhon', 'พระบรมมหาราชวัง', 'Phra Borom Maha Ratchawang', 10, 1001, 100101, 'ภาคกลาง', 'ภาคกลาง', 'ภาคกลาง', 'กรุงเทพมหานคร', '10200'\)[,;]$/m);

    const mysql = await readFile(path.join(directory, 'sql', 'mysql.sql'), 'utf8');
    assert.match(mysql, /^INSERT INTO `thai_postal_codes` \(`id`, `province`, `province_en`, `district`, `district_en`, `subdistrict`, `subdistrict_en`, `province_id`, `district_id`, `subdistrict_id`, `region`, `region_group`, `tourism_region`, `bangkok_metropolitan`, `postal_code`\) VALUES$/m);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('renders NULL for missing codes in combined sql', () => {
  const sql = toPostgresql([{ ...records[0], provinceId: undefined, districtId: null, subdistrictId: '' }]);

  assert.match(sql, /^  \(1, 'กรุงเทพ''มหานคร', 'Bangkok', 'พระนคร', 'Phra Nakhon', 'พระบรมมหาราชวัง', 'Phra Borom Maha Ratchawang', NULL, NULL, NULL, 'ภาคกลาง', 'ภาคกลาง', 'ภาคกลาง', 'กรุงเทพมหานคร', '10200'\)[,;]$/m);
});

test('generates mongodb insertMany script with custom collection', () => {
  const script = toMongodb(records, { collectionName: 'postal_codes' });

  assert.match(script, /db\.getCollection\("postal_codes"\)\.insertMany/);
  assert.match(script, /"postalCode": "10200"/);
});

test('generates relational mongodb seed script', () => {
  const script = toMongodbRelational(records);

  assert.match(script, /db\.getCollection\("provinces"\)\.insertMany/);
  assert.match(script, /db\.getCollection\("postal_codes"\)\.insertMany/);
  assert.match(script, /"provinceId": 10,/);
});

test('keys the relational mongodb seed script on DOPA codes', () => {
  const script = toMongodbRelational(records);

  assert.match(script, /"id": 10,/);
  assert.match(script, /"id": 1001,/);
  assert.match(script, /"id": 100105,/);
  assert.match(script, /"districtId": 1001,/);
  assert.match(script, /"region": "ภาคกลาง",/);
  assert.match(script, /"regionGroup": "ภาคเหนือ",/);
  assert.match(script, /"tourismRegion": "ภาคเหนือ"/);
});

test('generates relational mongodb seed script with custom collections', () => {
  const script = toMongodbRelational(records, {
    relationalCollections: {
      provinces: 'geo_provinces',
      districts: 'geo_districts',
      subdistricts: 'geo_subdistricts',
      postalCodes: 'geo_postal_codes'
    }
  });

  assert.match(script, /db\.getCollection\("geo_provinces"\)\.insertMany/);
  assert.match(script, /db\.getCollection\("geo_postal_codes"\)\.insertMany/);
});

test('generates combined and relational DB outputs by default', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));

  try {
    await generateOutputs(records, { outputDir: directory, formats: ['postgresql', 'mysql', 'mongodb'] });

    assert.match(await readFile(path.join(directory, 'sql', 'postgresql.sql'), 'utf8'), /thai_postal_codes/);
    assert.match(await readFile(path.join(directory, 'sql', 'postgresql-relational.sql'), 'utf8'), /CREATE TABLE IF NOT EXISTS provinces/);
    assert.match(await readFile(path.join(directory, 'sql', 'mysql.sql'), 'utf8'), /thai_postal_codes/);
    assert.match(await readFile(path.join(directory, 'sql', 'mysql-relational.sql'), 'utf8'), /CREATE TABLE IF NOT EXISTS `provinces`/);
    assert.match(await readFile(path.join(directory, 'mongodb', 'thai-postal-codes.mongodb.js'), 'utf8'), /thai_postal_codes/);
    assert.match(await readFile(path.join(directory, 'mongodb', 'thai-postal-codes.relational.mongodb.js'), 'utf8'), /postal_codes/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('keeps both dbLayout modes working for every db format', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));

  try {
    await generateOutputs(records, { outputDir: path.join(directory, 'combined'), formats: ['postgresql', 'mysql', 'mongodb'], sql: { dbLayout: 'combined' }, mongodb: { dbLayout: 'combined' } });
    assert.match(await readFile(path.join(directory, 'combined', 'sql', 'postgresql.sql'), 'utf8'), /thai_postal_codes/);
    await assert.rejects(readFile(path.join(directory, 'combined', 'sql', 'postgresql-relational.sql'), 'utf8'), /ENOENT/);
    await assert.rejects(readFile(path.join(directory, 'combined', 'mongodb', 'thai-postal-codes.relational.mongodb.js'), 'utf8'), /ENOENT/);

    await generateOutputs(records, { outputDir: path.join(directory, 'relational'), formats: ['postgresql', 'mysql', 'mongodb'], sql: { dbLayout: 'relational' }, mongodb: { dbLayout: 'relational' } });
    assert.match(await readFile(path.join(directory, 'relational', 'sql', 'mysql-relational.sql'), 'utf8'), /CREATE TABLE IF NOT EXISTS `provinces`/);
    await assert.rejects(readFile(path.join(directory, 'relational', 'sql', 'mysql.sql'), 'utf8'), /ENOENT/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('drops a record missing a code from relational files only and warns once', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));
  const originalWrite = process.stderr.write;
  const warnings = [];

  try {
    process.stderr.write = (chunk) => {
      warnings.push(String(chunk));
      return true;
    };
    try {
      await generateOutputs([records[2], { ...records[3], districtId: null }], { outputDir: directory, formats: ['json', 'csv'] });
    } finally {
      process.stderr.write = originalWrite;
    }

    const provinces = JSON.parse(await readFile(path.join(directory, 'relational', 'provinces.json'), 'utf8'));
    const districts = JSON.parse(await readFile(path.join(directory, 'relational', 'districts.json'), 'utf8'));
    const subdistricts = JSON.parse(await readFile(path.join(directory, 'relational', 'subdistricts.json'), 'utf8'));
    const postalCodes = JSON.parse(await readFile(path.join(directory, 'relational', 'postal-codes.json'), 'utf8'));

    assert.deepStrictEqual(provinces.map((row) => row.id), [50]);
    assert.deepStrictEqual(districts.map((row) => row.id), [5001]);
    assert.deepStrictEqual(subdistricts.map((row) => row.id), [500101]);
    assert.deepStrictEqual(postalCodes.map((row) => row.subdistrictId), [500101]);

    const combined = JSON.parse(await readFile(path.join(directory, 'thai-postal-codes.json'), 'utf8'));
    assert.strictEqual(combined.length, 2);
    assert.deepStrictEqual(combined.map((record) => record.subdistrict), ['ศรีภูมิ', 'ระแหง']);
    assert.strictEqual(combined[1].districtId, null);

    const csv = await readFile(path.join(directory, 'thai-postal-codes.csv'), 'utf8');
    assert.strictEqual(csv.trim().split('\n').length, 3);
    assert.match(csv, /^4,ตาก,Tak,เมืองตาก,Mueang Tak,ระแหง,Rahaeng,63,,630101,ภาคตะวันตก,ภาคเหนือ,ภาคเหนือ,ต่างจังหวัด,63000,ตาก,เมืองตาก,ระแหง$/m);

    assert.strictEqual(warnings.length, 1);
    assert.match(warnings[0], /^thai-geo-db: warning: excluded 1 record with a missing province, district or subdistrict code from the relational outputs; it appears only in the combined files\.\n$/);
  } finally {
    process.stderr.write = originalWrite;
    await rm(directory, { recursive: true, force: true });
  }
});

test('cleans output directory before generating when requested', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-'));

  try {
    await writeFile(path.join(directory, 'stale.txt'), 'old', 'utf8');
    await generateOutputs(records, { outputDir: directory, formats: ['json'], cleanOutput: true });

    await assert.rejects(readFile(path.join(directory, 'stale.txt'), 'utf8'), /ENOENT/);
    assert.match(await readFile(path.join(directory, 'thai-postal-codes.json'), 'utf8'), /"postalCode": "10200"/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
