import { flatValue } from '../schema.js';

// SQL Server rejects more than 1000 rows in one VALUES list.
const BATCH_SIZE = 1000;

const quoteString = (value) => `'${String(value).replace(/'/g, "''")}'`;

const postgresqlDialect = {
  // Always quoted, so reserved words such as "user" or "order" stay usable.
  identifier: (value) => `"${String(value).replace(/"/g, '""')}"`,
  preamble: ["SET client_encoding = 'UTF8';"],
  begin: 'BEGIN;',
  commit: 'COMMIT;',
  type: ({ type, size }) => {
    if (type === 'boolean') return 'BOOLEAN';
    return type === 'code' ? `CHAR(${size})` : `VARCHAR(${size})`;
  },
  string: quoteString,
  boolean: (value) => (value ? 'TRUE' : 'FALSE'),
  drop: (table) => `DROP TABLE IF EXISTS ${table};`,
  createTable: (table, body) => [`CREATE TABLE IF NOT EXISTS ${table} (`, body.join(',\n'), ');'],
  separateIndex: true
};

export const sqliteDialect = {
  ...postgresqlDialect,
  preamble: ['PRAGMA foreign_keys = ON;'],
  type: ({ type }) => (type === 'boolean' ? 'INTEGER' : 'TEXT'),
  boolean: (value) => (value ? '1' : '0')
};

const mysqlDialect = {
  identifier: (value) => `\`${String(value).replace(/`/g, '``')}\``,
  preamble: ['SET NAMES utf8mb4;'],
  begin: 'START TRANSACTION;',
  commit: 'COMMIT;',
  type: postgresqlDialect.type,
  // MySQL treats a backslash inside a string literal as an escape character.
  string: (value) => quoteString(String(value).replace(/\\/g, '\\\\')),
  boolean: (value) => (value ? '1' : '0'),
  drop: (table) => `DROP TABLE IF EXISTS ${table};`,
  createTable: (table, body) => [
    `CREATE TABLE IF NOT EXISTS ${table} (`,
    body.join(',\n'),
    ') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'
  ],
  separateIndex: false
};

const mssqlDialect = {
  identifier: (value) => `[${String(value).replace(/]/g, ']]')}]`,
  preamble: ['SET NOCOUNT ON;', 'SET XACT_ABORT ON;'],
  // The byte order mark makes sqlcmd and SSMS read the file as UTF-8.
  byteOrderMark: '﻿',
  begin: 'BEGIN TRANSACTION;',
  commit: 'COMMIT TRANSACTION;',
  type: ({ type, size }) => {
    if (type === 'boolean') return 'BIT';
    return type === 'code' ? `CHAR(${size})` : `NVARCHAR(${size})`;
  },
  string: (value) => `N${quoteString(value)}`,
  boolean: (value) => (value ? '1' : '0'),
  drop: (table) => `DROP TABLE IF EXISTS ${table};`,
  createTable: (table, body) => [
    `IF OBJECT_ID(N${quoteString(table)}, N'U') IS NULL`,
    `CREATE TABLE ${table} (`,
    body.join(',\n'),
    ');'
  ],
  separateIndex: false
};

export const SQL_DIALECTS = { postgresql: postgresqlDialect, mysql: mysqlDialect, mssql: mssqlDialect };

/**
 * @param spec table description from schema.js
 * @param name physical table name
 * @param references table key to physical name; `null` omits foreign keys
 * @param columnNames default column name to physical column name
 */
export function createStatements(dialect, spec, name, references, columnNames = {}) {
  const { identifier } = dialect;
  const physical = (column) => columnNames[column] ?? column;
  const table = identifier(name);
  const indexName = (column) => identifier(`${name}_${physical(column)}_idx`);
  const body = spec.columns.map((column) => `  ${identifier(physical(column.column))} ${dialect.type(column)} NOT NULL`);

  body.push(`  PRIMARY KEY (${spec.primaryKey.map((column) => identifier(physical(column))).join(', ')})`);
  if (references) {
    for (const { column, table: target } of spec.foreignKeys) {
      body.push(`  CONSTRAINT ${identifier(`${name}_${column}_fk`)} FOREIGN KEY (${identifier(column)}) REFERENCES ${identifier(references[target])} (${identifier('id')})`);
    }
  }
  if (!dialect.separateIndex) {
    body.push(...spec.indexes.map((column) => `  INDEX ${indexName(column)} (${identifier(physical(column))})`));
  }

  const lines = dialect.createTable(table, body);
  if (dialect.separateIndex) {
    lines.push(...spec.indexes.map((column) => `CREATE INDEX IF NOT EXISTS ${indexName(column)} ON ${table} (${identifier(physical(column))});`));
  }
  return lines;
}

function insertStatements(dialect, spec, name, rows, columnNames) {
  const columns = spec.columns.map(({ column }) => dialect.identifier(columnNames[column] ?? column)).join(', ');
  const literal = (row, { field, type }) => (type === 'boolean' ? dialect.boolean(row[field]) : dialect.string(flatValue(row[field])));
  const lines = [];

  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const batch = rows.slice(start, start + BATCH_SIZE);
    lines.push(`INSERT INTO ${dialect.identifier(name)} (${columns}) VALUES`);
    lines.push(`${batch.map((row) => `  (${spec.columns.map((column) => literal(row, column)).join(', ')})`).join(',\n')};`);
  }
  return lines;
}

/**
 * Render one SQL script for the given tables.
 * @param tables ordered `{ spec, name, rows, columnNames? }`, referenced tables first
 */
export function toSqlScript(dialectName, tables, options = {}) {
  const dialect = SQL_DIALECTS[dialectName];
  const { dropTable = false, createTable = true, insertRows = true, foreignKeys = true } = options;
  const names = Object.fromEntries(tables.map(({ spec, name }) => [spec.key, name]));
  const lines = ['-- Generated by thai-geo-db', ...dialect.preamble];

  if (dropTable) {
    lines.push(...tables.toReversed().map(({ name }) => dialect.drop(dialect.identifier(name))));
  }
  if (createTable) {
    for (const { spec, name, columnNames } of tables) {
      lines.push(...createStatements(dialect, spec, name, foreignKeys ? names : null, columnNames));
    }
  }
  if (insertRows && tables.some(({ rows }) => rows.length > 0)) {
    lines.push(dialect.begin);
    for (const { spec, name, rows, columnNames = {} } of tables) {
      lines.push(...insertStatements(dialect, spec, name, rows, columnNames));
    }
    lines.push(dialect.commit);
  }

  return `${dialect.byteOrderMark ?? ''}${lines.join('\n')}\n`;
}
