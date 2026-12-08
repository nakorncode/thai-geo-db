import { createHash } from 'node:crypto';
import { appendFile, copyFile, cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { extractPostalCodesFromXlsx } from './extract.js';
import { cleanOutputs, generateOutputs } from './generate.js';
import { toRelationalData } from './relational.js';

export const DEFAULT_SOURCE_URL = 'https://github.com/ThepExcel/download/raw/master/ThepExcel-Thailand-Tambon.xlsx';

// A workbook below these counts is truncated or restructured, not a real update.
const MINIMUM_COUNTS = { provinces: 77, districts: 900, subdistricts: 7000, postalCodes: 7000 };

export async function updateSource({ url, source, table, outputDir, check = false }) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download failed with HTTP ${response.status}: ${url}`);
  }
  const downloaded = Buffer.from(await response.arrayBuffer());
  const current = await readFile(source).catch(() => null);

  if (current && sha256(current) === sha256(downloaded)) {
    console.log('The source workbook is already up to date.');
    await report(false);
    return { changed: false };
  }

  const workDir = await mkdtemp(path.join(tmpdir(), 'thai-geo-db-'));
  try {
    const candidate = path.join(workDir, 'source.xlsx');
    await writeFile(candidate, downloaded);

    const records = await extractPostalCodesFromXlsx(candidate, { tableName: table });
    validate(records);

    const previous = current ? await extractPostalCodesFromXlsx(source, { tableName: table }) : [];
    const difference = compare(previous, records);
    console.log(`The workbook changed: ${difference.added.length} added, ${difference.removed.length} removed, ${difference.modified.length} modified record(s).`);
    for (const [label, keys] of Object.entries(difference)) {
      for (const key of keys.slice(0, 20)) {
        console.log(`  ${label}: ${key}`);
      }
    }
    // A re-saved workbook with identical records is not worth a notification.
    await report(Object.values(difference).some((keys) => keys.length > 0));

    if (!check) {
      // A generator failure must leave the current files as they were.
      const staging = path.join(workDir, 'dist');
      const written = await generateOutputs(records, { outputDir: staging, cleanOutput: true });
      await cleanOutputs(outputDir);
      await cp(staging, outputDir, { recursive: true });
      // Last, so that an interrupted copy is retried by the next run.
      await copyFile(candidate, source);
      console.log(`Updated ${source} and generated ${written.length} file(s) in ${outputDir}.`);
    }
    return { changed: true, ...difference };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export function validate(records) {
  const data = toRelationalData(records);
  for (const [name, minimum] of Object.entries(MINIMUM_COUNTS)) {
    if (data[name].length < minimum) {
      throw new Error(`Refusing the workbook: only ${data[name].length} ${name}, expected at least ${minimum}.`);
    }
  }
  const invalid = records.find((record) => !isValid(record));
  if (invalid) {
    throw new Error(`Refusing the workbook: invalid field in record ${JSON.stringify(invalid)}`);
  }
}

const CODE_PATTERNS = {
  provinceId: /^\d{2}$/,
  districtId: /^\d{4}$/,
  tambonId: /^\d{6}$/,
  postalCode: /^\d{5}$/,
  postalCodeMain: /^\d{5}$/
};

function isValid(record) {
  const values = Object.values(record).flat();
  // "#N/A", "#REF!" and similar are broken spreadsheet formulas.
  return Object.values(record).every((value) => value.length > 0)
    && values.every((value) => !value.startsWith('#') && value !== '[object Object]')
    && Object.entries(CODE_PATTERNS).every(([field, pattern]) => pattern.test(record[field]))
    && record.postalCodeAll.every((code) => CODE_PATTERNS.postalCode.test(code));
}

export function compare(previous, next) {
  const index = (records) => new Map(records.map((record) => [`${record.tambonId} ${record.postalCode} ${record.fullSlug}`, JSON.stringify(record)]));
  const before = index(previous);
  const after = index(next);

  return {
    added: [...after.keys()].filter((key) => !before.has(key)),
    removed: [...before.keys()].filter((key) => !after.has(key)),
    modified: [...after.keys()].filter((key) => before.has(key) && before.get(key) !== after.get(key))
  };
}

// Lets a GitHub Actions workflow branch on the result.
async function report(changed) {
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  }
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}
