// Rebuilds every output from the committed workbook into a temporary directory
// and fails when the committed dist/ differs.
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SOURCE, DEFAULT_TABLE_NAME } from '../src/defaults.js';
import { extractPostalCodesFromXlsx } from '../src/extract.js';
import { generateOutputs } from '../src/generate.js';

const root = path.resolve(import.meta.dirname, '..');
const committed = path.join(root, 'dist');
const fresh = await mkdtemp(path.join(tmpdir(), 'thai-geo-db-dist-'));

async function listFiles(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}

// A SQLite file records the library version in its header, so compare contents.
function dumpDatabase(filePath) {
  const database = new DatabaseSync(filePath, { readOnly: true });
  try {
    const schema = database.prepare('SELECT type, name, sql FROM sqlite_master ORDER BY type, name').all();
    const rows = schema
      .filter((object) => object.type === 'table')
      .map((object) => database.prepare(`SELECT * FROM "${object.name}" ORDER BY rowid`).all());
    return JSON.stringify({ schema, rows });
  } finally {
    database.close();
  }
}

async function fingerprint(filePath) {
  const content = filePath.endsWith('.sqlite') ? dumpDatabase(filePath) : await readFile(filePath);
  return createHash('sha256').update(content).digest('hex');
}

try {
  const records = await extractPostalCodesFromXlsx(path.join(root, DEFAULT_SOURCE), { tableName: DEFAULT_TABLE_NAME });
  await generateOutputs(records, { outputDir: fresh, cleanOutput: true });

  const expected = await listFiles(fresh);
  const actual = await listFiles(committed);
  const problems = [
    ...expected.filter((file) => !actual.includes(file)).map((file) => `missing: dist/${file}`),
    ...actual.filter((file) => !expected.includes(file)).map((file) => `unexpected: dist/${file}`)
  ];
  for (const file of expected.filter((name) => actual.includes(name))) {
    if (await fingerprint(path.join(fresh, file)) !== await fingerprint(path.join(committed, file))) {
      problems.push(`stale: dist/${file}`);
    }
  }

  if (problems.length > 0) {
    console.error(`${problems.join('\n')}\n\nRun "npm run build" and commit dist/.`);
    process.exitCode = 1;
  } else {
    console.log(`dist/ matches the workbook: ${expected.length} files.`);
  }
} finally {
  await rm(fresh, { recursive: true, force: true });
}
