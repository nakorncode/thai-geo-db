import { createHash } from 'node:crypto';
import { RECORD_FIELDS } from './schema.js';

export function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function splitPostalCodes(value) {
  return normalizeText(value)
    .split('/')
    .map((part) => normalizePostalCode(part))
    .filter((part) => part.length > 0);
}

export function normalizePostalCode(value) {
  const text = normalizeText(value).replace(/\.0$/, '');
  const digits = text.replace(/\D/g, '');
  return digits.length > 0 ? digits.padStart(5, '0') : text;
}

export function toSlug(value, style = 'slug-case') {
  const words = slugWords(value);
  if (words.length === 0) {
    return '';
  }

  if (style === 'snake_case') {
    return words.map((word) => word.toLowerCase()).join('_');
  }
  if (style === 'camelCase') {
    return words.map((word, index) => (index === 0 ? word.toLowerCase() : capitalize(word))).join('');
  }
  if (style === 'PascalCase') {
    return words.map(capitalize).join('');
  }
  if (style === 'UPPER_UNDERSCORE_CASE') {
    return words.map((word) => word.toUpperCase()).join('_');
  }
  if (style === 'lowercase') {
    return words.join('').toLowerCase();
  }
  if (style === 'UPPERCASE') {
    return words.join('').toUpperCase();
  }

  return words.map((word) => word.toLowerCase()).join('-');
}

export function normalizeRecords(rows, options = {}) {
  const slugStyle = options.slugStyle ?? 'slug-case';
  const seen = new Set();
  const records = [];

  for (const row of rows) {
    const province = normalizeText(row.province);
    const provinceEn = normalizeText(row.provinceEn);
    const provinceId = normalizeText(row.provinceId);
    const district = normalizeText(row.district);
    const districtEn = normalizeText(row.districtEn);
    const districtId = normalizeText(row.districtId);
    const subdistrict = normalizeText(row.subdistrict);
    const subdistrictEn = normalizeText(row.subdistrictEn);
    const tambonId = normalizeText(row.tambonId);
    const postalCode = normalizePostalCode(row.postalCode);
    const postalCodeMain = normalizePostalCode(row.postalCodeMain);
    const postalCodeAll = splitPostalCodes(row.postalCodeAll);
    const provinceFull = normalizeText(row.provinceFull);
    const provinceFullEn = normalizeText(row.provinceFullEn);
    const districtFull = normalizeText(row.districtFull);
    const districtFullEn = normalizeText(row.districtFullEn);
    const subdistrictFull = normalizeText(row.subdistrictFull);
    const subdistrictFullEn = normalizeText(row.subdistrictFullEn);
    const region = normalizeText(row.region);
    const regionFourGroups = normalizeText(row.regionFourGroups);
    const regionTourism = normalizeText(row.regionTourism);
    const regionMetropolitan = normalizeText(row.regionMetropolitan);

    if (!province || !district || !subdistrict || !postalCode) {
      continue;
    }

    const key = [province, district, subdistrict, postalCode].join('\u001f');
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    records.push({
      province,
      provinceEn,
      provinceFull,
      provinceFullEn,
      provinceId,
      district,
      districtEn,
      districtFull,
      districtFullEn,
      districtId,
      subdistrict,
      subdistrictEn,
      subdistrictFull,
      subdistrictFullEn,
      tambonId,
      postalCode,
      postalCodeMain,
      postalCodeAll,
      region,
      regionFourGroups,
      regionTourism,
      regionMetropolitan
    });
  }

  records.sort((a, b) => (
    a.province.localeCompare(b.province, 'th') ||
    a.district.localeCompare(b.district, 'th') ||
    a.subdistrict.localeCompare(b.subdistrict, 'th') ||
    a.postalCode.localeCompare(b.postalCode)
  ));

  return disambiguateSubdistricts(records.map((record) => {
    const provinceSlug = toSlug(record.provinceEn || record.province, slugStyle);
    const districtSlug = toSlug(record.districtEn || record.district, slugStyle);
    const subdistrictSlug = toSlug(record.subdistrictEn || record.subdistrict, slugStyle);

    return {
      ...record,
      provinceSlug,
      districtSlug,
      subdistrictSlug
    };
  }));
}

function subdistrictIdentity(record) {
  return record.tambonId || [record.province, record.district, record.subdistrict].join('|');
}

function candidateSlug(record) {
  return [record.provinceSlug, record.districtSlug, record.subdistrictSlug].join('/');
}

// Two subdistricts can share a name once English transliteration collapses them,
// for example แม่คะ and แม่ข่า both becoming mae-kha. The parent path cannot tell
// them apart, so a colliding subdistrict carries a stable suffix: its source id,
// or a digest of its Thai name when the source carries no id.
function disambiguateSubdistricts(records) {
  const subdistrictsBySlug = new Map();
  for (const record of records) {
    const slug = candidateSlug(record);
    if (!subdistrictsBySlug.has(slug)) {
      subdistrictsBySlug.set(slug, new Map());
    }
    const group = subdistrictsBySlug.get(slug);
    if (!group.has(subdistrictIdentity(record))) {
      group.set(subdistrictIdentity(record), record);
    }
  }

  const suffixByIdentity = new Map();
  for (const group of subdistrictsBySlug.values()) {
    if (group.size < 2) {
      continue;
    }
    for (const [identity, record] of group) {
      suffixByIdentity.set(identity, record.tambonId || stableDigest(record.subdistrict));
    }
  }

  return records.map((record) => {
    const suffix = suffixByIdentity.get(subdistrictIdentity(record));
    const subdistrictSlug = suffix ? `${record.subdistrictSlug}-${suffix}` : record.subdistrictSlug;

    const complete = {
      ...record,
      subdistrictSlug,
      fullSlug: [record.provinceSlug, record.districtSlug, subdistrictSlug].join('/')
    };

    return Object.fromEntries(RECORD_FIELDS.map((field) => [field, complete[field]]));
  });
}

function stableDigest(value) {
  return createHash('sha1').update(normalizeText(value)).digest('hex').slice(0, 6);
}

function slugWords(value) {
  return normalizeText(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036F]/g, '')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function capitalize(value) {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
