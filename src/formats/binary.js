import { writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import ExcelJS from 'exceljs';
import { parquetWriteBuffer } from 'hyparquet-writer';
import JSZip from 'jszip';
import { flatValue } from '../schema.js';
import { createStatements, sqliteDialect } from './sql.js';

// Fixed so that rebuilding unchanged data yields an unchanged workbook.
const WORKBOOK_DATE = new Date(Date.UTC(2000, 0, 1));

const cell = (row, { field, type }) => (type === 'boolean' ? row[field] : String(flatValue(row[field])));

export async function writeXlsx(filePath, sheets) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'thai-geo-db';
  workbook.lastModifiedBy = 'thai-geo-db';
  workbook.created = WORKBOOK_DATE;
  workbook.modified = WORKBOOK_DATE;

  for (const { name, columns, rows } of sheets) {
    const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = columns.map(({ field }) => ({ header: field, key: field, width: Math.max(18, field.length + 2) }));
    sheet.getRow(1).font = { bold: true };
    // Codes are written as strings so Excel never turns them into numbers.
    for (const row of rows) {
      sheet.addRow(columns.map((column) => cell(row, column)));
    }
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  }

  // ExcelJS stamps zip entries with the current time, so repack them.
  const zip = await JSZip.loadAsync(await workbook.xlsx.writeBuffer());
  const output = new JSZip();
  for (const name of Object.keys(zip.files).sort()) {
    if (!zip.files[name].dir) {
      output.file(name, await zip.files[name].async('nodebuffer'), { date: WORKBOOK_DATE, createFolders: false });
    }
  }
  await writeFile(filePath, await output.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

export async function writeParquet(filePath, rows, columns) {
  const columnData = columns.map((column) => ({
    name: column.column,
    data: rows.map((row) => cell(row, column)),
    type: column.type === 'boolean' ? 'BOOLEAN' : 'STRING'
  }));
  await writeFile(filePath, Buffer.from(parquetWriteBuffer({ columnData })));
}

/** @param tables ordered `{ spec, name, rows }`, referenced tables first. */
export function writeSqlite(filePath, tables) {
  const database = new DatabaseSync(filePath);
  try {
    database.exec('PRAGMA foreign_keys = ON');
    database.exec('BEGIN');
    const names = Object.fromEntries(tables.map(({ spec, name }) => [spec.key, name]));
    for (const { spec, name, rows } of tables) {
      database.exec(createStatements(sqliteDialect, spec, name, names).join('\n'));
      const placeholders = spec.columns.map(() => '?').join(', ');
      const insert = database.prepare(`INSERT INTO ${sqliteDialect.identifier(name)} VALUES (${placeholders})`);
      for (const row of rows) {
        insert.run(...spec.columns.map((column) => (column.type === 'boolean' ? Number(row[column.field]) : cell(row, column))));
      }
    }
    database.exec('COMMIT');
  } finally {
    database.close();
  }
}
