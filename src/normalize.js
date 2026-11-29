export function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function normalizePostalCode(value) {
  const text = normalizeText(value).replace(/\.0$/, '');
  const digits = text.replace(/\D/g, '');
  return digits.length > 0 ? digits.padStart(5, '0') : text;
}

// DOPA codes (ProvinceID, DistrictID, TambonID) are whole numbers in the source
// workbook, so anything that is not a whole number is a gap and stays null.
export function normalizeCode(value) {
  const text = normalizeText(value).replace(/\.0+$/, '');
  if (!/^\d+$/.test(text)) {
    return null;
  }
  return Number(text);
}

// Region columns keep the source Thai text as-is; an empty cell is a gap, not a value.
function normalizeRegion(value) {
  const text = normalizeText(value);
  return text === '' ? null : text;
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
    const district = normalizeText(row.district);
    const districtEn = normalizeText(row.districtEn);
    const subdistrict = normalizeText(row.subdistrict);
    const subdistrictEn = normalizeText(row.subdistrictEn);
    const postalCode = normalizePostalCode(row.postalCode);

    if (!province || !district || !subdistrict || !postalCode) {
      continue;
    }

    const key = [province, district, subdistrict, postalCode].join('\u001f');
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    records.push({
      provinceId: normalizeCode(row.provinceId),
      province,
      provinceEn,
      districtId: normalizeCode(row.districtId),
      district,
      districtEn,
      subdistrictId: normalizeCode(row.subdistrictId),
      subdistrict,
      subdistrictEn,
      postalCode,
      region: normalizeRegion(row.region),
      regionGroup: normalizeRegion(row.regionGroup),
      tourismRegion: normalizeRegion(row.tourismRegion),
      bangkokMetropolitan: normalizeRegion(row.bangkokMetropolitan)
    });
  }

  records.sort((a, b) => (
    a.province.localeCompare(b.province, 'th') ||
    a.district.localeCompare(b.district, 'th') ||
    a.subdistrict.localeCompare(b.subdistrict, 'th') ||
    a.postalCode.localeCompare(b.postalCode)
  ));

  return records.map((record, index) => ({
    id: index + 1,
    provinceId: record.provinceId,
    province: record.province,
    provinceEn: record.provinceEn,
    districtId: record.districtId,
    district: record.district,
    districtEn: record.districtEn,
    subdistrictId: record.subdistrictId,
    subdistrict: record.subdistrict,
    subdistrictEn: record.subdistrictEn,
    postalCode: record.postalCode,
    region: record.region,
    regionGroup: record.regionGroup,
    tourismRegion: record.tourismRegion,
    bangkokMetropolitan: record.bangkokMetropolitan,
    provinceSlug: toSlug(record.provinceEn || record.province, slugStyle),
    districtSlug: toSlug(record.districtEn || record.district, slugStyle),
    subdistrictSlug: toSlug(record.subdistrictEn || record.subdistrict, slugStyle)
  }));
}

function slugWords(value) {
  return normalizeText(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function capitalize(value) {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
