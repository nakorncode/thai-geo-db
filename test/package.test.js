import assert from 'node:assert/strict';
import test from 'node:test';
import {
  districts,
  findByPostalCode,
  getDistrict,
  getDistricts,
  getPostalCodes,
  getProvince,
  getSubdistrict,
  getSubdistricts,
  postalCodes,
  provinces,
  subdistricts
} from '../lib/index.js';
import { RELATIONAL_TABLES } from '../src/schema.js';

test('published data has the documented fields', () => {
  const data = { provinces, districts, subdistricts, postalCodes };

  for (const table of RELATIONAL_TABLES) {
    assert.deepEqual(Object.keys(data[table.key][0]), table.columns.map((column) => column.field), table.key);
  }
});

test('every reference resolves', () => {
  assert.equal(provinces.length, 77);
  assert.ok(districts.every((district) => getProvince(district.provinceId)));
  assert.ok(subdistricts.every((item) => getDistrict(item.districtId)?.provinceId === item.provinceId));
  assert.ok(postalCodes.every((item) => getSubdistrict(item.subdistrictId)));
});

test('each subdistrict has exactly one main postal code', () => {
  const mains = postalCodes.filter((item) => item.isMain);

  assert.equal(mains.length, subdistricts.length);
  assert.ok(mains.every((item) => getSubdistrict(item.subdistrictId).postalCodeMain === item.postalCode));
});

test('lookup helpers walk the hierarchy', () => {
  const [district] = getDistricts('50');
  const [subdistrict] = getSubdistricts(district.id);
  const [code] = getPostalCodes(subdistrict.id);

  assert.ok(findByPostalCode(code).some((match) => match.subdistrict.id === subdistrict.id && match.province.id === '50'));
});

test('lookup helpers accept numbers and return empty results for unknown codes', () => {
  assert.equal(getProvince(10).nameEn, 'Bangkok');
  assert.deepEqual(getDistricts('00'), []);
  assert.deepEqual(findByPostalCode('00000'), []);
  assert.equal(getSubdistrict('000000'), undefined);
});

test('callers cannot corrupt the indexes by changing a returned list', () => {
  getDistricts('50').length = 0;

  assert.ok(getDistricts('50').length > 0);
});
