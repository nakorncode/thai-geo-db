import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SQL_OPTIONS } from '../src/defaults.js';
import { toSqlScript } from '../src/formats/sql.js';
import { generateOutputs, readCanonicalRecords } from '../src/generate.js';
import { normalizeRecords } from '../src/normalize.js';
import { buildTree, toRelationalData } from '../src/relational.js';
import { COMBINED_TABLE, RELATIONAL_TABLES } from '../src/schema.js';

const row = (overrides) => ({
  province: 'เชียงใหม่',
  provinceEn: 'Chiang Mai',
  provinceId: '50',
  district: 'ฝาง',
  districtEn: 'Fang',
  districtId: '5009',
  subdistrict: 'เวียง',
  subdistrictEn: "Wiang's",
  tambonId: '500901',
  postalCode: '50110',
  postalCodeMain: '50110',
  postalCodeAll: '50110/50320',
  ...overrides
});

const records = normalizeRecords([
  row({}),
  row({ postalCode: '50320' }),
  row({ subdistrict: 'ม่อนปิ่น', subdistrictEn: 'Mon Pin', tambonId: '500903', postalCodeAll: '50110' })
]);

async function withOutput(options, check) {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-test-'));
  try {
    const written = await generateOutputs(records, { outputDir, ...options });
    await check(outputDir, written);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
}

const readText = (directory, file) => readFile(path.join(directory, file), 'utf8');

test('relational data is keyed on DOPA codes', () => {
  const data = toRelationalData(records);

  assert.deepEqual(data.provinces.map((item) => item.id), ['50']);
  assert.deepEqual(data.districts.map((item) => [item.id, item.provinceId]), [['5009', '50']]);
  assert.deepEqual(data.subdistricts.map((item) => item.id), ['500901', '500903']);
  assert.deepEqual(data.postalCodes.map((item) => [item.subdistrictId, item.postalCode, item.isMain]), [
    ['500901', '50110', true],
    ['500901', '50320', false],
    ['500903', '50110', true]
  ]);
});

test('relational data refuses a record without codes', () => {
  assert.throws(() => toRelationalData([{ ...records[0], tambonId: '' }]), /no tambonId/);
});

test('tree nests districts, subdistricts and postal codes', () => {
  const [province] = buildTree(records);

  assert.equal(province.districts[0].subdistricts.length, 2);
  assert.deepEqual(province.districts[0].subdistricts[0].postalCodes, ['50110', '50320']);
});

test('writes every format for the combined and the four relational tables', async () => {
  await withOutput({}, async (outputDir, written) => {
    for (const extension of ['json', 'jsonl', 'csv', 'txt', 'yaml', 'xml', 'xlsx', 'parquet']) {
      assert.ok(existsSync(path.join(outputDir, `thai-postal-codes.${extension}`)), extension);
      for (const table of RELATIONAL_TABLES) {
        assert.ok(existsSync(path.join(outputDir, 'relational', `${table.file}.${extension}`)), `${table.file}.${extension}`);
      }
    }
    for (const dialect of ['postgresql', 'mysql', 'mssql']) {
      for (const file of [`${dialect}.sql`, `${dialect}-relational.sql`, `${dialect}/provinces.sql`, `${dialect}/postal-codes.sql`]) {
        assert.ok(existsSync(path.join(outputDir, 'sql', file)), file);
      }
    }
    assert.equal(new Set(written).size, written.length);
  });
});

test('SQLite output enforces its relations', async () => {
  await withOutput({ formats: ['sqlite'] }, async (outputDir) => {
    const database = new DatabaseSync(path.join(outputDir, 'thai-postal-codes.sqlite'), { readOnly: true });
    try {
      const count = (table) => database.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get().total;

      assert.equal(count('thai_postal_codes'), 3);
      assert.equal(count('postal_codes'), 3);
      assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
    } finally {
      database.close();
    }
  });
});

test('PostgreSQL and SQLite flavored scripts load into an engine and escape quotes', () => {
  const data = toRelationalData(records);
  const tables = RELATIONAL_TABLES.map((spec) => ({ spec, name: DEFAULT_SQL_OPTIONS.relationalTables[spec.key], rows: data[spec.key] }));
  // SQLite understands this script once the PostgreSQL client setting is removed.
  const script = toSqlScript('postgresql', tables).replace("SET client_encoding = 'UTF8';", '').replace(/TRUE/g, '1').replace(/FALSE/g, '0');
  const database = new DatabaseSync(':memory:');
  try {
    database.exec(script);

    assert.equal(database.prepare("SELECT name_en FROM subdistricts WHERE id = '500901'").get().name_en, "Wiang's");
  } finally {
    database.close();
  }
});

test('dialect specifics: encoding, booleans, escaping and identifiers', () => {
  const table = { spec: COMBINED_TABLE, name: 'thai_postal_codes', rows: [{ ...records[0], province: 'a\\b' }] };

  assert.match(toSqlScript('mysql', [table]), /SET NAMES utf8mb4;/);
  assert.match(toSqlScript('mysql', [table]), /'a\\\\b'/);
  assert.match(toSqlScript('postgresql', [table]), /'a\\b'/);
  assert.ok(toSqlScript('mssql', [table]).startsWith('﻿'));
  assert.match(toSqlScript('mssql', [table]), /N'เชียงใหม่'|N'a\\b'/);
});

test('batches inserts below the SQL Server row limit', () => {
  const rows = Array.from({ length: 2500 }, () => records[0]);
  const script = toSqlScript('mssql', [{ spec: COMBINED_TABLE, name: 't', rows }]);

  assert.equal(script.match(/INSERT INTO/g).length, 3);
});

test('applies custom table, column and DDL options', async () => {
  const sql = { tableName: 'geo', columns: { id: 'slug_path', postalCode: 'zip' }, dropTable: true, insertRows: false, dbLayout: 'combined' };

  await withOutput({ formats: ['postgresql'], sql }, async (outputDir, written) => {
    const script = await readText(outputDir, 'sql/postgresql.sql');

    assert.equal(written.length, 1);
    assert.match(script, /DROP TABLE IF EXISTS "geo";/);
    assert.match(script, /PRIMARY KEY \("slug_path", "zip"\)/);
    assert.match(script, /"geo_zip_idx" ON "geo" \("zip"\)/);
    assert.doesNotMatch(script, /INSERT INTO|full_slug|"postal_code" CHAR/);
  });
});

test('applies custom relational and collection names', async () => {
  const names = { provinces: 'th_provinces', districts: 'th_districts', subdistricts: 'th_subdistricts', postalCodes: 'th_postal_codes' };

  await withOutput({ formats: ['mysql', 'mongodb'], sql: { relationalTables: names }, mongodb: { relationalCollections: names } }, async (outputDir) => {
    assert.match(await readText(outputDir, 'sql/mysql-relational.sql'), /REFERENCES `th_provinces` \(`id`\)/);
    assert.match(await readText(outputDir, 'mongodb/thai-postal-codes.relational.mongodb.js'), /getCollection\("th_postal_codes"\)/);
  });
});

test('rejects an unknown format or layout before deleting anything', async () => {
  await withOutput({ formats: ['csv'] }, async (outputDir) => {
    for (const [options, message] of [
      [{ formats: ['csv', 'pdf'] }, /Unsupported output format: pdf/],
      [{ formats: ['mysql'], sql: { dbLayout: 'x' } }, /Unsupported DB layout/]
    ]) {
      await assert.rejects(generateOutputs(records, { outputDir, cleanOutput: true, ...options }), message);
      assert.ok(existsSync(path.join(outputDir, 'thai-postal-codes.csv')));
    }
  });
});

test('accepts comma separated formats', async () => {
  await withOutput({ formats: ['csv,tree'] }, async (outputDir) => {
    assert.ok(existsSync(path.join(outputDir, 'thai-postal-codes.csv')));
    assert.ok(existsSync(path.join(outputDir, 'thai-postal-codes.tree.json')));
  });
});

test('cleaning removes generated files only and keeps the canonical JSON', async () => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), 'thai-geo-db-test-'));
  try {
    await mkdir(path.join(outputDir, 'notes'));
    await writeFile(path.join(outputDir, 'notes', 'keep.txt'), 'keep');
    await writeFile(path.join(outputDir, 'thai-postal-codes.xml'), 'stale');
    await mkdir(path.join(outputDir, 'sql'));
    await writeFile(path.join(outputDir, 'sql', 'mine.sql'), 'keep');

    await generateOutputs(records, { outputDir, formats: ['csv'], cleanOutput: true });

    assert.ok(existsSync(path.join(outputDir, 'notes', 'keep.txt')));
    assert.ok(!existsSync(path.join(outputDir, 'thai-postal-codes.xml')));
    assert.ok(existsSync(path.join(outputDir, 'sql', 'mine.sql')));
    assert.deepEqual(await readCanonicalRecords(outputDir), records);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('rebuilding the workbook yields identical bytes', async () => {
  await withOutput({ formats: ['xlsx', 'parquet'] }, async (outputDir) => {
    const files = ['thai-postal-codes.xlsx', 'thai-postal-codes.parquet'];
    const first = await Promise.all(files.map((file) => readFile(path.join(outputDir, file))));
    // Zip timestamps have a two second resolution.
    await new Promise((resolve) => setTimeout(resolve, 2100));
    await generateOutputs(records, { outputDir, formats: ['xlsx', 'parquet'] });
    const second = await Promise.all(files.map((file) => readFile(path.join(outputDir, file))));

    assert.deepEqual(second, first);
  });
});
