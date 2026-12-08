import { flatValue } from '../schema.js';

export const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

export const toJsonLines = (rows) => `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`;

export function toCsv(rows, columns) {
  const fields = columns.map((column) => column.field);
  const lines = rows.map((row) => fields.map((field) => csvCell(flatValue(row[field]))).join(','));
  return `${[fields.join(','), ...lines].join('\n')}\n`;
}

function csvCell(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toTsv(rows, columns) {
  const fields = columns.map((column) => column.field);
  const lines = rows.map((row) => fields.map((field) => String(flatValue(row[field]))).join('\t'));
  return `${[fields.join('\t'), ...lines].join('\n')}\n`;
}

/** Headerless "subdistrict, district, province, postal code" listing. */
export function toPlainText(records) {
  return `${records.map((record) => [record.subdistrict, record.district, record.province, record.postalCode].join('\t')).join('\n')}\n`;
}

export function toXml(rows, columns, rootName, elementName) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', `<${rootName} count="${rows.length}">`];
  for (const row of rows) {
    lines.push(`  <${elementName}>`);
    for (const { field } of columns) {
      lines.push(`    <${field}>${xmlEscape(flatValue(row[field]))}</${field}>`);
    }
    lines.push(`  </${elementName}>`);
  }
  lines.push(`</${rootName}>`);
  return `${lines.join('\n')}\n`;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
