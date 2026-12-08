import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { extractPostalCodesFromXlsx } from '../src/extract.js';
import { normalizePostalCode, normalizeRecords, toSlug } from '../src/normalize.js';
import { RECORD_FIELDS } from '../src/schema.js';
import { compare, validate } from '../src/update.js';

const fixturePath = path.join(import.meta.dirname, 'fixtures', 'postal-codes.fixture.xlsx');
const sourcePath = path.join(import.meta.dirname, '..', 'sources', 'thai-postal-codes.xlsx');

// Extracted once: the committed workbook is large and every test only reads it.
const committed = extractPostalCodesFromXlsx(sourcePath);

const row = (overrides) => ({
  province: 'เชียงใหม่',
  district: 'ฝาง',
  subdistrict: 'เวียง',
  postalCode: '50110',
  ...overrides
});

test('reads the postal code table and joins English names from the tambon table', async () => {
  const records = await extractPostalCodesFromXlsx(fixturePath);

  assert.deepEqual(
    records.map((record) => [record.province, record.postalCode, record.tambonId, record.fullSlug]),
    [
      ['กรุงเทพมหานคร', '10200', '100101', 'bangkok/phra-nakhon/phra-borom-maha-ratchawang'],
      ['เชียงใหม่', '50200', '500101', 'chiang-mai/mueang-chiang-mai/si-phum']
    ]
  );
});

test('every committed record has every field, in schema order', async () => {
  const records = await committed;

  assert.ok(records.length >= 7000);
  for (const record of records) {
    assert.deepEqual(Object.keys(record), RECORD_FIELDS);
    assert.ok(Object.values(record).every((value) => value.length > 0), record.fullSlug);
    assert.match(record.provinceId, /^\d{2}$/);
    assert.match(record.districtId, /^\d{4}$/);
    assert.match(record.tambonId, /^\d{6}$/);
    assert.match(record.postalCode, /^\d{5}$/);
    assert.ok(record.tambonId.startsWith(record.districtId) && record.districtId.startsWith(record.provinceId));
    assert.ok(record.postalCodeAll.includes(record.postalCode));
  }
});

test('fullSlug and postalCode identify one record', async () => {
  const records = await committed;
  const keys = new Set(records.map((record) => `${record.fullSlug} ${record.postalCode}`));

  assert.equal(keys.size, records.length);
  assert.equal(new Set(records.map((record) => record.fullSlug)).size, new Set(records.map((record) => record.tambonId)).size);
});

test('suffixes colliding subdistrict slugs with the tambon code', () => {
  const records = normalizeRecords([
    row({ subdistrict: 'แม่คะ', subdistrictEn: 'Mae Kha', districtEn: 'Fang', provinceEn: 'Chiang Mai', tambonId: '500910' }),
    row({ subdistrict: 'แม่ข่า', subdistrictEn: 'Mae Kha', districtEn: 'Fang', provinceEn: 'Chiang Mai', tambonId: '500911' })
  ]);

  assert.deepEqual(records.map((record) => record.fullSlug).sort(), [
    'chiang-mai/fang/mae-kha-500910',
    'chiang-mai/fang/mae-kha-500911'
  ]);
});

test('normalizes whitespace, deduplicates rows and skips incomplete ones', () => {
  const records = normalizeRecords([
    row({ subdistrict: '  เวียง ' }),
    row({}),
    row({ postalCode: '' })
  ]);

  assert.equal(records.length, 1);
  assert.equal(records[0].subdistrict, 'เวียง');
  assert.equal(records[0].subdistrictSlug, 'เวียง');
});

test('keeps postal codes as five digit strings', () => {
  assert.equal(normalizePostalCode(10200), '10200');
  assert.equal(normalizePostalCode('10200.0'), '10200');
  assert.equal(normalizePostalCode(''), '');
});

test('supports the documented slug styles', () => {
  const value = 'Chiang Mai';

  assert.deepEqual(
    ['slug-case', 'snake_case', 'camelCase', 'PascalCase', 'UPPER_UNDERSCORE_CASE', 'lowercase', 'UPPERCASE'].map((style) => toSlug(value, style)),
    ['chiang-mai', 'chiang_mai', 'chiangMai', 'ChiangMai', 'CHIANG_MAI', 'chiangmai', 'CHIANGMAI']
  );
});

test('update refuses a truncated workbook and accepts the committed one', async () => {
  const records = await committed;

  assert.doesNotThrow(() => validate(records));
  assert.throws(() => validate(records.slice(0, 100)), /Refusing the workbook/);
});

test('update refuses spreadsheet errors and malformed codes', async () => {
  const records = await committed;
  const broken = (overrides) => [{ ...records[0], ...overrides }, ...records.slice(1)];

  for (const overrides of [{ region: '#N/A' }, { postalCode: '#REF!' }, { tambonId: '1234' }, { postalCodeAll: ['1'] }]) {
    assert.throws(() => validate(broken(overrides)), /invalid field/, JSON.stringify(overrides));
  }
});

test('update reports added, removed and modified records', async () => {
  const records = (await committed).slice(0, 3);
  const next = [records[0], { ...records[1], region: 'x' }, { ...records[2], postalCode: '99999' }];

  const difference = compare(records, next);

  assert.equal(difference.added.length, 1);
  assert.equal(difference.removed.length, 1);
  assert.equal(difference.modified.length, 1);
});
