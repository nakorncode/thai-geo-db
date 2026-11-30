import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { extractPostalCodesFromXlsx } from '../src/extract.js';
import { normalizeRecords } from '../src/normalize.js';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.join(testDirectory, 'fixtures', 'postal-codes.fixture.xlsx');
const sourcePath = path.join(testDirectory, '..', 'sources', 'thai-postal-codes.xlsx');

const CANONICAL_KEYS = [
  'id',
  'provinceId',
  'province',
  'provinceEn',
  'districtId',
  'district',
  'districtEn',
  'subdistrictId',
  'subdistrict',
  'subdistrictEn',
  'postalCode',
  'region',
  'regionGroup',
  'tourismRegion',
  'bangkokMetropolitan',
  'provinceSlug',
  'districtSlug',
  'subdistrictSlug'
];

// The fixture master table has TambonID but no ProvinceID, DistrictID, or region columns,
// so these six fields must arrive as null rather than undefined or a guess.
const MISSING_IN_FIXTURE = [
  'provinceId',
  'districtId',
  'region',
  'regionGroup',
  'tourismRegion',
  'bangkokMetropolitan'
];

// assert.strictEqual(null, undefined) throws, and the key check catches a dropped property,
// so a regression from null to undefined cannot stay green here.
function assertNullField(record, field) {
  assert.ok(Object.hasOwn(record, field), `${field} must be present on record ${record.id}, not undefined`);
  assert.strictEqual(record[field], null, `${field} must be null on record ${record.id}, not undefined`);
}

// undefined disappears from JSON.stringify entirely, which would silently strip the key
// from dist/thai-postal-codes.json; this asserts every expected key survives a round trip.
function assertKeysSurviveJson(record, fields) {
  const roundTripped = JSON.parse(JSON.stringify(record));
  assert.deepStrictEqual(
    Object.keys(roundTripped).filter((key) => fields.includes(key)),
    fields
  );
}

test('extracts and normalizes rows from table named รหัสไปรษณีย์', async () => {
  const records = await extractPostalCodesFromXlsx(fixturePath, { tableName: 'รหัสไปรษณีย์' });

  assert.deepStrictEqual(records, [
    {
      id: 1,
      provinceId: null,
      province: 'กรุงเทพมหานคร',
      provinceEn: 'Bangkok',
      districtId: null,
      district: 'พระนคร',
      districtEn: 'Phra Nakhon',
      subdistrictId: 100101,
      subdistrict: 'พระบรมมหาราชวัง',
      subdistrictEn: 'Phra Borom Maha Ratchawang',
      postalCode: '10200',
      region: null,
      regionGroup: null,
      tourismRegion: null,
      bangkokMetropolitan: null,
      provinceSlug: 'bangkok',
      districtSlug: 'phra-nakhon',
      subdistrictSlug: 'phra-borom-maha-ratchawang'
    },
    {
      id: 2,
      provinceId: null,
      province: 'เชียงใหม่',
      provinceEn: 'Chiang Mai',
      districtId: null,
      district: 'เมืองเชียงใหม่',
      districtEn: 'Mueang Chiang Mai',
      subdistrictId: 500101,
      subdistrict: 'ศรีภูมิ',
      subdistrictEn: 'Si Phum',
      postalCode: '50200',
      region: null,
      regionGroup: null,
      tourismRegion: null,
      bangkokMetropolitan: null,
      provinceSlug: 'chiang-mai',
      districtSlug: 'mueang-chiang-mai',
      subdistrictSlug: 'si-phum'
    }
  ]);

  for (const record of records) {
    for (const field of MISSING_IN_FIXTURE) {
      assertNullField(record, field);
    }
  }

  assertKeysSurviveJson(records[0], MISSING_IN_FIXTURE);
});

test('extracts from worksheet named รหัสไปรษณีย์ when the table has a generic name', async () => {
  const records = await extractPostalCodesFromXlsx(fixturePath, { tableName: 'WorksheetFallback' });

  assert.strictEqual(records.length, 1);
  assert.deepStrictEqual(records[0], {
    id: 1,
    provinceId: null,
    province: 'กรุงเทพมหานคร',
    provinceEn: 'Bangkok',
    districtId: null,
    district: 'สัมพันธวงศ์',
    districtEn: 'Samphanthawong',
    subdistrictId: 101301,
    subdistrict: 'จักรวรรดิ',
    subdistrictEn: 'Chakkrawat',
    postalCode: '10100',
    region: null,
    regionGroup: null,
    tourismRegion: null,
    bangkokMetropolitan: null,
    provinceSlug: 'bangkok',
    districtSlug: 'samphanthawong',
    subdistrictSlug: 'chakkrawat'
  });

  for (const field of MISSING_IN_FIXTURE) {
    assertNullField(records[0], field);
  }
});

test('supports alternate slug styles', async () => {
  const records = await extractPostalCodesFromXlsx(fixturePath, { tableName: 'รหัสไปรษณีย์', slugStyle: 'PascalCase' });

  assert.strictEqual(records[0].districtSlug, 'PhraNakhon');
  assert.strictEqual(records[1].subdistrictSlug, 'SiPhum');
});

test('normalizes DOPA codes to numbers and passes region fields through', () => {
  const records = normalizeRecords([
    {
      provinceId: '10',
      province: 'กรุงเทพมหานคร',
      provinceEn: 'Bangkok',
      districtId: 1001,
      district: 'พระนคร',
      districtEn: 'Phra Nakhon',
      subdistrictId: '100105',
      subdistrict: 'พระบรมมหาราชวัง',
      subdistrictEn: 'Phra Borom Maha Ratchawang',
      postalCode: 10200,
      region: 'ภาคกลาง',
      regionGroup: '  ภาคกลาง  ',
      tourismRegion: 'ภาคกลาง',
      bangkokMetropolitan: 'กรุงเทพมหานครและปริมณฑล'
    },
    {
      provinceId: 'ไม่ทราบ',
      province: 'เชียงใหม่',
      provinceEn: 'Chiang Mai',
      districtId: '',
      district: 'เมืองเชียงใหม่',
      districtEn: 'Mueang Chiang Mai',
      subdistrictId: null,
      subdistrict: 'ศรีภูมิ',
      subdistrictEn: 'Si Phum',
      postalCode: '50200',
      region: '  ',
      regionGroup: undefined,
      tourismRegion: null,
      bangkokMetropolitan: ''
    }
  ]);

  assert.strictEqual(records.length, 2);
  assert.deepStrictEqual(Object.keys(records[0]), CANONICAL_KEYS);
  assert.deepStrictEqual(Object.keys(records[1]), CANONICAL_KEYS);
  assert.deepStrictEqual(records[0], {
    id: 1,
    provinceId: 10,
    province: 'กรุงเทพมหานคร',
    provinceEn: 'Bangkok',
    districtId: 1001,
    district: 'พระนคร',
    districtEn: 'Phra Nakhon',
    subdistrictId: 100105,
    subdistrict: 'พระบรมมหาราชวัง',
    subdistrictEn: 'Phra Borom Maha Ratchawang',
    postalCode: '10200',
    region: 'ภาคกลาง',
    regionGroup: 'ภาคกลาง',
    tourismRegion: 'ภาคกลาง',
    bangkokMetropolitan: 'กรุงเทพมหานครและปริมณฑล',
    provinceSlug: 'bangkok',
    districtSlug: 'phra-nakhon',
    subdistrictSlug: 'phra-borom-maha-ratchawang'
  });
  // A gap in the source becomes null, never undefined and never a guess.
  assert.deepStrictEqual(records[1], {
    id: 2,
    provinceId: null,
    province: 'เชียงใหม่',
    provinceEn: 'Chiang Mai',
    districtId: null,
    district: 'เมืองเชียงใหม่',
    districtEn: 'Mueang Chiang Mai',
    subdistrictId: null,
    subdistrict: 'ศรีภูมิ',
    subdistrictEn: 'Si Phum',
    postalCode: '50200',
    region: null,
    regionGroup: null,
    tourismRegion: null,
    bangkokMetropolitan: null,
    provinceSlug: 'chiang-mai',
    districtSlug: 'mueang-chiang-mai',
    subdistrictSlug: 'si-phum'
  });

  const gapFields = ['provinceId', 'districtId', 'subdistrictId', 'region', 'regionGroup', 'tourismRegion', 'bangkokMetropolitan'];

  for (const field of gapFields) {
    assertNullField(records[1], field);
  }

  assertKeysSurviveJson(records[1], gapFields);
});

test('carries DOPA codes and the four region fields from the committed workbook', async () => {
  const records = await extractPostalCodesFromXlsx(sourcePath, { tableName: 'รหัสไปรษณีย์' });

  assert.strictEqual(records.length, 7537);

  for (const record of records) {
    const label = `${record.province}/${record.district}/${record.subdistrict}`;

    for (const field of ['provinceId', 'districtId', 'subdistrictId']) {
      assert.strictEqual(typeof record[field], 'number', `${field} must be a number for ${label}`);
      assert.ok(Number.isInteger(record[field]), `${field} must be an integer for ${label}`);
    }

    for (const field of ['region', 'regionGroup', 'tourismRegion', 'bangkokMetropolitan']) {
      assert.strictEqual(typeof record[field], 'string', `${field} must be a string for ${label}`);
      assert.notStrictEqual(record[field].trim(), '', `${field} must not be empty for ${label}`);
    }
  }

  assert.strictEqual(new Set(records.map((record) => record.provinceId)).size, 77);
});
