import ExcelJS from 'exceljs';
import { normalizeRecords, normalizeText } from './normalize.js';

const HEADER_ALIASES = {
  tambonId: ['tambonid', 'subdistrictid'],
  province: ['province', 'provincethai', 'จังหวัด'],
  provinceEn: ['provinceeng', 'provinceen'],
  provinceFull: ['provincethai'],
  provinceFullEn: ['provinceeng'],
  provinceId: ['provinceid'],
  district: ['districtthaishort', 'district', 'districtthai', 'อำเภอ', 'อําเภอ', 'เขต'],
  districtEn: ['districtengshort', 'districteng', 'districten'],
  districtFull: ['districtthai'],
  districtFullEn: ['districteng'],
  districtId: ['districtid'],
  subdistrict: ['tambonthaishort', 'subdistrict', 'tambonthai', 'ตำบล', 'ตําบล', 'แขวง'],
  subdistrictEn: ['tambonengshort', 'subdistricteng', 'tamboneng', 'subdistricten'],
  subdistrictFull: ['tambonthai'],
  subdistrictFullEn: ['tamboneng'],
  postalCode: ['postalcode', 'post_code', 'postcode', 'zip', 'zipcode', 'รหัสไปรษณีย์'],
  postalCodeMain: ['postcodemain'],
  postalCodeAll: ['postcodeall'],
  region: ['ภูมิภาคอย่างเป็นทางการ'],
  regionFourGroups: ['ภูมิภาคแบบสี่ภูมิภาค'],
  regionTourism: ['ภูมิภาคการท่องเที่ยวแห่งประเทศไทย', 'ภูมิภาคท่องเที่ยวแห่งประเทศไทย'],
  regionMetropolitan: ['กรุงเทพปริมณฑลต่างจังหวัด']
};

const JOINED_FIELDS = [
  'provinceEn', 'provinceFull', 'provinceFullEn', 'provinceId',
  'districtEn', 'districtFull', 'districtFullEn', 'districtId',
  'subdistrictEn', 'subdistrictFull', 'subdistrictFullEn',
  'postalCodeMain', 'postalCodeAll',
  'region', 'regionFourGroups', 'regionTourism', 'regionMetropolitan'
];

export async function extractPostalCodesFromXlsx(sourcePath, options = {}) {
  const tableName = options.tableName ?? options.table ?? 'รหัสไปรษณีย์';
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(sourcePath);

  const table = findWorkbookTable(workbook, tableName);
  if (!table) {
    throw new Error(`Cannot find Excel table named "${tableName}".`);
  }

  const rows = readTableRows(table.worksheet, table.ref);
  if (rows.length === 0) {
    return [];
  }

  const headerMap = mapHeaders(rows[0]);
  const missing = ['province', 'district', 'subdistrict', 'postalCode'].filter((field) => headerMap[field] === undefined);
  if (missing.length > 0) {
    throw new Error(`Missing required column(s): ${missing.join(', ')}`);
  }

  const tambonDatabase = readTambonDatabase(workbook);
  const rawRows = rows.slice(1).map((row) => {
    const joined = (field) => valueWithTambonFallback(row, headerMap[field], tambonDatabase, headerMap.tambonId, field);
    const record = {
      tambonId: headerMap.tambonId === undefined ? undefined : row[headerMap.tambonId],
      province: row[headerMap.province],
      district: row[headerMap.district],
      subdistrict: row[headerMap.subdistrict],
      postalCode: row[headerMap.postalCode]
    };
    for (const field of JOINED_FIELDS) {
      record[field] = joined(field);
    }
    return record;
  });

  return normalizeRecords(rawRows, { slugStyle: options.slugStyle });
}

function readTambonDatabase(workbook) {
  const table = findWorkbookTable(workbook, 'ThepExcelTambon') ?? findWorkbookTable(workbook, 'TambonDatabase');
  if (!table) {
    return new Map();
  }

  const rows = readTableRows(table.worksheet, table.ref);
  if (rows.length === 0) {
    return new Map();
  }

  const headerMap = mapHeaders(rows[0]);
  if (headerMap.tambonId === undefined) {
    return new Map();
  }

  const tambons = new Map();
  for (const row of rows.slice(1)) {
    const tambonId = normalizeText(row[headerMap.tambonId]);
    if (!tambonId) {
      continue;
    }

    const entry = {};
    for (const field of JOINED_FIELDS) {
      entry[field] = headerMap[field] === undefined ? '' : row[headerMap[field]];
    }
    tambons.set(tambonId, entry);
  }

  return tambons;
}

function valueWithTambonFallback(row, columnIndex, tambonDatabase, tambonIdColumnIndex, field) {
  if (columnIndex !== undefined) {
    return row[columnIndex];
  }
  if (tambonIdColumnIndex === undefined) {
    return undefined;
  }
  const tambonId = normalizeText(row[tambonIdColumnIndex]);
  return tambonDatabase.get(tambonId)?.[field];
}

function findWorkbookTable(workbook, tableName) {
  for (const worksheet of workbook.worksheets) {
    const table = getWorksheetTable(worksheet, tableName);
    if (table) {
      return {
        worksheet,
        ref: table.ref
      };
    }

    if (worksheet.name === tableName) {
      const firstTable = getFirstWorksheetTable(worksheet);
      if (firstTable) {
        return {
          worksheet,
          ref: firstTable.ref
        };
      }
    }
  }
  return null;
}

function getWorksheetTable(worksheet, tableName) {
  if (typeof worksheet.getTable === 'function') {
    try {
      const table = worksheet.getTable(tableName);
      const ref = table?.table?.ref ?? table?.table?.tableRef ?? table?.model?.ref ?? table?.ref;
      if (ref) {
        return { ref };
      }
    } catch {
      // Continue with model-based lookup for ExcelJS versions that expose tables differently.
    }
  }

  const modelTables = worksheet.model?.tables ?? [];
  for (const table of modelTables) {
    if (table.name === tableName || table.displayName === tableName) {
      return { ref: table.ref ?? table.tableRef };
    }
  }

  return null;
}

function getFirstWorksheetTable(worksheet) {
  const modelTable = worksheet.model?.tables?.[0];
  if (modelTable) {
    return { ref: modelTable.ref ?? modelTable.tableRef };
  }

  const tableNames = Object.keys(worksheet.tables ?? {});
  if (tableNames.length > 0 && typeof worksheet.getTable === 'function') {
    try {
      const table = worksheet.getTable(tableNames[0]);
      const ref = table?.table?.ref ?? table?.table?.tableRef ?? table?.model?.ref ?? table?.ref;
      if (ref) {
        return { ref };
      }
    } catch {
      // Ignore and let the caller report that no usable table was found.
    }
  }

  return null;
}

function readTableRows(worksheet, rangeRef) {
  const range = parseRange(rangeRef);
  const rows = [];

  for (let rowNumber = range.startRow; rowNumber <= range.endRow; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values = [];
    for (let columnNumber = range.startCol; columnNumber <= range.endCol; columnNumber += 1) {
      values.push(normalizeCellValue(row.getCell(columnNumber).value));
    }
    rows.push(values);
  }

  return rows;
}

function mapHeaders(headerRow) {
  const normalizedHeaders = headerRow.map((header) => normalizeHeader(header));
  const mapped = {};

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    for (const alias of aliases.map(normalizeHeader)) {
      const index = normalizedHeaders.findIndex((header) => header === alias);
      if (index !== -1) {
        mapped[field] = index;
        break;
      }
    }
  }

  return mapped;
}

function normalizeHeader(value) {
  return normalizeText(value).toLowerCase().replace(/[\s_-]+/g, '');
}

function normalizeCellValue(value) {
  if (!value || typeof value !== 'object' || value instanceof Date) {
    return value;
  }
  if ('richText' in value) {
    return value.richText.map((part) => part.text).join('');
  }
  if ('error' in value) {
    // Kept visible so that validation can refuse it.
    return value.error;
  }
  if ('text' in value) {
    return normalizeCellValue(value.text);
  }
  // A formula without a cached result reads as empty.
  return normalizeCellValue(value.result ?? '');
}

function parseRange(ref) {
  const match = String(ref).match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
  if (!match) {
    throw new Error(`Unsupported table range: ${ref}`);
  }

  return {
    startCol: columnNameToNumber(match[1]),
    startRow: Number(match[2]),
    endCol: columnNameToNumber(match[3]),
    endRow: Number(match[4])
  };
}

function columnNameToNumber(name) {
  return name.toUpperCase().split('').reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0);
}
