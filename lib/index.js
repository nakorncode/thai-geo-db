import districts from '../dist/relational/districts.json' with { type: 'json' };
import postalCodes from '../dist/relational/postal-codes.json' with { type: 'json' };
import provinces from '../dist/relational/provinces.json' with { type: 'json' };
import subdistricts from '../dist/relational/subdistricts.json' with { type: 'json' };

export { districts, postalCodes, provinces, subdistricts };

const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
const groupBy = (rows, key) => {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], []);
    groups.get(row[key]).push(row);
  }
  return groups;
};

// Indexes are built on first use so that importing the data costs nothing extra.
let cache;
const indexes = () => (cache ??= {
  province: byId(provinces),
  district: byId(districts),
  subdistrict: byId(subdistricts),
  districtsByProvince: groupBy(districts, 'provinceId'),
  subdistrictsByDistrict: groupBy(subdistricts, 'districtId'),
  codesBySubdistrict: groupBy(postalCodes, 'subdistrictId'),
  rowsByPostalCode: groupBy(postalCodes, 'postalCode')
});

export const getProvince = (id) => indexes().province.get(String(id));

export const getDistrict = (id) => indexes().district.get(String(id));

export const getSubdistrict = (id) => indexes().subdistrict.get(String(id));

export const getDistricts = (provinceId) => [...(indexes().districtsByProvince.get(String(provinceId)) ?? [])];

export const getSubdistricts = (districtId) => [...(indexes().subdistrictsByDistrict.get(String(districtId)) ?? [])];

export const getPostalCodes = (subdistrictId) => (indexes().codesBySubdistrict.get(String(subdistrictId)) ?? []).map((row) => row.postalCode);

export function findByPostalCode(postalCode) {
  return (indexes().rowsByPostalCode.get(String(postalCode)) ?? []).map((row) => {
    const subdistrict = getSubdistrict(row.subdistrictId);
    return {
      postalCode: row.postalCode,
      isMain: row.isMain,
      subdistrict,
      district: getDistrict(subdistrict.districtId),
      province: getProvince(subdistrict.provinceId)
    };
  });
}
