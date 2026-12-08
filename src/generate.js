import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { ALL_FORMATS, CANONICAL_BASENAME, DEFAULT_MONGODB_OPTIONS, DEFAULT_SQL_OPTIONS } from './defaults.js';
import { writeParquet, writeSqlite, writeXlsx } from './formats/binary.js';
import { toMongodb, toMongodbRelational } from './formats/mongodb.js';
import { SQL_DIALECTS, toSqlScript } from './formats/sql.js';
import { toCsv, toJson, toJsonLines, toPlainText, toTsv, toXml } from './formats/text.js';
import { buildTree, toRelationalData } from './relational.js';
import { COMBINED_TABLE, RECORD_COLUMNS, RELATIONAL_TABLES } from './schema.js';

// Formats that write one combined file plus one file per relational table.
const DATA_FORMATS = {
  json: (rows) => toJson(rows),
  jsonl: (rows) => toJsonLines(rows),
  csv: (rows, columns) => toCsv(rows, columns),
  txt: (rows, columns) => toTsv(rows, columns),
  yaml: (rows) => YAML.stringify(rows),
  xml: (rows, columns, root, element) => toXml(rows, columns, root, element)
};

export async function readCanonicalRecords(outputDir) {
  return JSON.parse(await readFile(path.join(outputDir, `${CANONICAL_BASENAME}.json`), 'utf8'));
}

export async function writeCanonicalRecords(records, outputDir) {
  return writeOutput(outputDir, `${CANONICAL_BASENAME}.json`, toJson(records));
}

export async function generateOutputs(records, options = {}) {
  const formats = normalizeFormats(options.formats);
  const context = {
    records,
    data: toRelationalData(records),
    outputDir: options.outputDir ?? 'dist',
    sql: mergeSqlOptions(options.sql),
    mongodb: options.mongodb ?? {}
  };
  // Reject bad options before anything is deleted or written.
  dbLayout(context.sql);
  dbLayout(context.mongodb);

  if (options.cleanOutput) {
    await cleanOutputs(context.outputDir);
    // Later builds read the canonical file, so it survives any format choice.
    await writeCanonicalRecords(records, context.outputDir);
  }

  const written = [];
  for (const format of formats) {
    written.push(...await writeFormat(format, context));
  }
  return written;
}

async function writeFormat(format, context) {
  if (format in DATA_FORMATS) return writeDataFormat(format, context);
  if (format in SQL_DIALECTS) return writeSqlFormat(format, context);
  if (format === 'tree') return writeTree(context);
  if (format === 'xlsx') return writeWorkbooks(context);
  if (format === 'parquet') return writeParquetFiles(context);
  if (format === 'sqlite') return writeSqliteDatabase(context);
  return writeMongodb(context);
}

async function writeDataFormat(format, { records, data, outputDir }) {
  const serialize = DATA_FORMATS[format];
  const combined = format === 'txt' ? toPlainText(records) : serialize(records, RECORD_COLUMNS, 'records', 'record');
  const written = [await writeOutput(outputDir, `${CANONICAL_BASENAME}.${format}`, combined)];

  for (const table of RELATIONAL_TABLES) {
    const content = serialize(data[table.key], table.columns, table.key, table.element);
    written.push(await writeOutput(path.join(outputDir, 'relational'), `${table.file}.${format}`, content));
  }
  return written;
}

async function writeTree({ records, outputDir }) {
  const tree = buildTree(records);
  return [
    await writeOutput(outputDir, `${CANONICAL_BASENAME}.tree.json`, toJson(tree)),
    await writeOutput(outputDir, `${CANONICAL_BASENAME}.tree.min.json`, `${JSON.stringify(tree)}\n`)
  ];
}

async function writeWorkbooks({ records, data, outputDir }) {
  const relationalDir = path.join(outputDir, 'relational');
  const sheets = RELATIONAL_TABLES.map((table) => ({
    file: table.file,
    name: table.file.replace('-', '_'),
    columns: table.columns,
    rows: data[table.key]
  }));
  await mkdir(relationalDir, { recursive: true });

  const combined = path.join(outputDir, `${CANONICAL_BASENAME}.xlsx`);
  await writeXlsx(combined, [{ name: 'records', columns: RECORD_COLUMNS, rows: records }, ...sheets]);

  const written = [combined];
  for (const sheet of sheets) {
    const filePath = path.join(relationalDir, `${sheet.file}.xlsx`);
    await writeXlsx(filePath, [sheet]);
    written.push(filePath);
  }
  return written;
}

async function writeParquetFiles({ records, data, outputDir }) {
  const relationalDir = path.join(outputDir, 'relational');
  await mkdir(relationalDir, { recursive: true });

  const combined = path.join(outputDir, `${CANONICAL_BASENAME}.parquet`);
  await writeParquet(combined, records, RECORD_COLUMNS);

  const written = [combined];
  for (const table of RELATIONAL_TABLES) {
    const filePath = path.join(relationalDir, `${table.file}.parquet`);
    await writeParquet(filePath, data[table.key], table.columns);
    written.push(filePath);
  }
  return written;
}

async function writeSqliteDatabase({ records, data, outputDir }) {
  await mkdir(outputDir, { recursive: true });
  const filePath = path.join(outputDir, `${CANONICAL_BASENAME}.sqlite`);
  await rm(filePath, { force: true });
  writeSqlite(filePath, [
    { spec: COMBINED_TABLE, name: DEFAULT_SQL_OPTIONS.tableName, rows: records },
    ...relationalSqlTables(data, DEFAULT_SQL_OPTIONS.relationalTables)
  ]);
  return [filePath];
}

async function writeSqlFormat(dialect, { records, data, outputDir, sql }) {
  const sqlDir = path.join(outputDir, 'sql');
  const layout = dbLayout(sql);
  const written = [];

  if (layout !== 'relational') {
    const table = { spec: COMBINED_TABLE, name: sql.tableName, rows: records, columnNames: sql.columnNames };
    written.push(await writeOutput(sqlDir, `${dialect}.sql`, toSqlScript(dialect, [table], sql)));
  }
  if (layout !== 'combined') {
    const tables = relationalSqlTables(data, sql.relationalTables);
    written.push(await writeOutput(sqlDir, `${dialect}-relational.sql`, toSqlScript(dialect, tables, sql)));
    // One script per table, without foreign keys, so each loads on its own.
    for (const table of tables) {
      const content = toSqlScript(dialect, [table], { ...sql, foreignKeys: false });
      written.push(await writeOutput(path.join(sqlDir, dialect), `${table.file}.sql`, content));
    }
  }
  return written;
}

async function writeMongodb({ records, data, outputDir, mongodb }) {
  const mongoDir = path.join(outputDir, 'mongodb');
  const layout = dbLayout(mongodb);
  const written = [];

  if (layout !== 'relational') {
    const collection = mongodb.collectionName ?? DEFAULT_MONGODB_OPTIONS.collectionName;
    written.push(await writeOutput(mongoDir, `${CANONICAL_BASENAME}.mongodb.js`, toMongodb(records, collection)));
  }
  if (layout !== 'combined') {
    const collections = { ...DEFAULT_MONGODB_OPTIONS.relationalCollections, ...mongodb.relationalCollections };
    written.push(await writeOutput(mongoDir, `${CANONICAL_BASENAME}.relational.mongodb.js`, toMongodbRelational(data, collections)));
  }
  return written;
}

function relationalSqlTables(data, names) {
  return RELATIONAL_TABLES.map((spec) => ({ spec, file: spec.file, name: names[spec.key], rows: data[spec.key] }));
}

/** Every path, relative to the output directory, that this generator can write. */
function generatedPaths() {
  const dataExtensions = [...Object.keys(DATA_FORMATS), 'xlsx', 'parquet'];
  const combined = [...dataExtensions, 'sqlite', 'tree.json', 'tree.min.json']
    .map((extension) => `${CANONICAL_BASENAME}.${extension}`);
  const relational = RELATIONAL_TABLES.flatMap((table) => dataExtensions.map((extension) => `relational/${table.file}.${extension}`));
  const sql = Object.keys(SQL_DIALECTS).flatMap((dialect) => [
    `sql/${dialect}.sql`,
    `sql/${dialect}-relational.sql`,
    ...RELATIONAL_TABLES.map((table) => `sql/${dialect}/${table.file}.sql`)
  ]);
  const mongodb = ['', '.relational'].map((layout) => `mongodb/${CANONICAL_BASENAME}${layout}.mongodb.js`);
  return [...combined, ...relational, ...sql, ...mongodb];
}

/** Remove generated files and the folders they leave empty, never anything else. */
export async function cleanOutputs(outputDir) {
  for (const name of generatedPaths()) {
    await rm(path.join(outputDir, name), { force: true });
  }
  const folders = [...Object.keys(SQL_DIALECTS).map((dialect) => `sql/${dialect}`), 'sql', 'relational', 'mongodb'];
  for (const folder of folders) {
    // Fails, harmlessly, when the folder is missing or holds other files.
    await rmdir(path.join(outputDir, folder)).catch(() => {});
  }
}

function normalizeFormats(formats) {
  if (!formats || formats.length === 0) {
    return ALL_FORMATS;
  }
  const names = [formats].flat().flatMap((value) => String(value).split(',')).map((format) => format.trim()).filter(Boolean);
  const unknown = names.find((format) => !ALL_FORMATS.includes(format));
  if (unknown) {
    throw new Error(`Unsupported output format: ${unknown}`);
  }
  return names;
}

function mergeSqlOptions(options = {}) {
  const columns = { ...DEFAULT_SQL_OPTIONS.columns, ...options.columns };
  return {
    ...DEFAULT_SQL_OPTIONS,
    ...options,
    relationalTables: { ...DEFAULT_SQL_OPTIONS.relationalTables, ...options.relationalTables },
    // Default column name to the name requested for the combined table.
    columnNames: Object.fromEntries(Object.entries(DEFAULT_SQL_OPTIONS.columns).map(([key, column]) => [column, columns[key]]))
  };
}

function dbLayout(options = {}) {
  const layout = options.dbLayout ?? 'both';
  if (!['combined', 'relational', 'both'].includes(layout)) {
    throw new Error(`Unsupported DB layout: ${layout}`);
  }
  return layout;
}

async function writeOutput(directory, filename, content) {
  await mkdir(directory, { recursive: true });
  const filePath = path.join(directory, filename);
  await writeFile(filePath, content, 'utf8');
  return filePath;
}
