// The single description of every published table. All output formats derive
// their field names, column names, and column types from this file.

const text = (field, column, size = 191) => ({ field, column, type: 'text', size });
const code = (field, column, size) => ({ field, column, type: 'code', size });
const list = (field, column, size = 64) => ({ field, column, type: 'list', size });
const bool = (field, column) => ({ field, column, type: 'boolean' });

export const RECORD_COLUMNS = [
  text('fullSlug', 'full_slug'),
  code('provinceId', 'province_id', 2),
  text('province', 'province'),
  text('provinceEn', 'province_en'),
  code('districtId', 'district_id', 4),
  text('district', 'district'),
  text('districtEn', 'district_en'),
  code('tambonId', 'tambon_id', 6),
  text('subdistrict', 'subdistrict'),
  text('subdistrictEn', 'subdistrict_en'),
  code('postalCode', 'postal_code', 5),
  code('postalCodeMain', 'postal_code_main', 5),
  list('postalCodeAll', 'postal_code_all'),
  text('provinceFull', 'province_full'),
  text('provinceFullEn', 'province_full_en'),
  text('districtFull', 'district_full'),
  text('districtFullEn', 'district_full_en'),
  text('subdistrictFull', 'subdistrict_full'),
  text('subdistrictFullEn', 'subdistrict_full_en'),
  text('region', 'region'),
  text('regionFourGroups', 'region_four_groups'),
  text('regionTourism', 'region_tourism'),
  text('regionMetropolitan', 'region_metropolitan'),
  text('provinceSlug', 'province_slug'),
  text('districtSlug', 'district_slug'),
  text('subdistrictSlug', 'subdistrict_slug')
];

export const RECORD_FIELDS = RECORD_COLUMNS.map((column) => column.field);

export const COMBINED_TABLE = {
  key: 'records',
  columns: RECORD_COLUMNS,
  primaryKey: ['full_slug', 'postal_code'],
  foreignKeys: [],
  indexes: ['postal_code', 'province_id', 'district_id', 'tambon_id']
};

// Ordered so that every table comes after the tables it references.
export const RELATIONAL_TABLES = [
  {
    key: 'provinces',
    file: 'provinces',
    element: 'province',
    columns: [
      code('id', 'id', 2),
      text('name', 'name'),
      text('nameEn', 'name_en'),
      text('slug', 'slug'),
      text('region', 'region'),
      text('regionFourGroups', 'region_four_groups'),
      text('regionTourism', 'region_tourism'),
      text('regionMetropolitan', 'region_metropolitan')
    ],
    primaryKey: ['id'],
    foreignKeys: [],
    indexes: []
  },
  {
    key: 'districts',
    file: 'districts',
    element: 'district',
    columns: [
      code('id', 'id', 4),
      code('provinceId', 'province_id', 2),
      text('name', 'name'),
      text('nameEn', 'name_en'),
      text('nameFull', 'name_full'),
      text('nameFullEn', 'name_full_en'),
      text('slug', 'slug')
    ],
    primaryKey: ['id'],
    foreignKeys: [{ column: 'province_id', table: 'provinces' }],
    indexes: ['province_id']
  },
  {
    key: 'subdistricts',
    file: 'subdistricts',
    element: 'subdistrict',
    columns: [
      code('id', 'id', 6),
      code('districtId', 'district_id', 4),
      code('provinceId', 'province_id', 2),
      text('name', 'name'),
      text('nameEn', 'name_en'),
      text('nameFull', 'name_full'),
      text('nameFullEn', 'name_full_en'),
      text('slug', 'slug'),
      text('fullSlug', 'full_slug'),
      code('postalCodeMain', 'postal_code_main', 5)
    ],
    primaryKey: ['id'],
    foreignKeys: [
      { column: 'district_id', table: 'districts' },
      { column: 'province_id', table: 'provinces' }
    ],
    indexes: ['district_id', 'province_id']
  },
  {
    key: 'postalCodes',
    file: 'postal-codes',
    element: 'postalCode',
    columns: [
      code('subdistrictId', 'subdistrict_id', 6),
      code('postalCode', 'postal_code', 5),
      bool('isMain', 'is_main')
    ],
    primaryKey: ['subdistrict_id', 'postal_code'],
    foreignKeys: [{ column: 'subdistrict_id', table: 'subdistricts' }],
    indexes: ['postal_code']
  }
];

/** Value of a field in formats that have no native array type. */
export function flatValue(value) {
  return Array.isArray(value) ? value.join('|') : (value ?? '');
}
