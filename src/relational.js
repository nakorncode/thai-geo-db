const REQUIRED_CODES = ['provinceId', 'districtId', 'tambonId'];

export function toRelationalData(records) {
  const provinces = new Map();
  const districts = new Map();
  const subdistricts = new Map();
  const postalCodes = new Map();

  for (const record of records) {
    const missing = REQUIRED_CODES.filter((field) => !record[field]);
    if (missing.length > 0) {
      throw new Error(`Record ${record.fullSlug} has no ${missing.join(', ')}; relational outputs are keyed on those codes.`);
    }

    if (!provinces.has(record.provinceId)) {
      provinces.set(record.provinceId, {
        id: record.provinceId,
        name: record.province,
        nameEn: record.provinceEn,
        slug: record.provinceSlug,
        region: record.region,
        regionFourGroups: record.regionFourGroups,
        regionTourism: record.regionTourism,
        regionMetropolitan: record.regionMetropolitan
      });
    }

    if (!districts.has(record.districtId)) {
      districts.set(record.districtId, {
        id: record.districtId,
        provinceId: record.provinceId,
        name: record.district,
        nameEn: record.districtEn,
        nameFull: record.districtFull,
        nameFullEn: record.districtFullEn,
        slug: record.districtSlug
      });
    }

    if (!subdistricts.has(record.tambonId)) {
      subdistricts.set(record.tambonId, {
        id: record.tambonId,
        districtId: record.districtId,
        provinceId: record.provinceId,
        name: record.subdistrict,
        nameEn: record.subdistrictEn,
        nameFull: record.subdistrictFull,
        nameFullEn: record.subdistrictFullEn,
        slug: record.subdistrictSlug,
        fullSlug: record.fullSlug,
        postalCodeMain: record.postalCodeMain
      });
    }

    postalCodes.set(`${record.tambonId}-${record.postalCode}`, {
      subdistrictId: record.tambonId,
      postalCode: record.postalCode,
      isMain: record.postalCode === record.postalCodeMain
    });
  }

  const byId = (a, b) => a.id.localeCompare(b.id);
  return {
    provinces: [...provinces.values()].sort(byId),
    districts: [...districts.values()].sort(byId),
    subdistricts: [...subdistricts.values()].sort(byId),
    postalCodes: [...postalCodes.values()].sort((a, b) => (
      a.subdistrictId.localeCompare(b.subdistrictId) || a.postalCode.localeCompare(b.postalCode)
    ))
  };
}

export function buildTree(records) {
  const data = toRelationalData(records);
  const codesBySubdistrict = Map.groupBy(data.postalCodes, (row) => row.subdistrictId);
  const subdistrictsByDistrict = Map.groupBy(data.subdistricts, (row) => row.districtId);
  const districtsByProvince = Map.groupBy(data.districts, (row) => row.provinceId);
  const node = ({ id, name, nameEn, slug }) => ({ id, name, nameEn, slug });

  return data.provinces.map((province) => ({
    ...node(province),
    region: province.region,
    districts: districtsByProvince.get(province.id).map((district) => ({
      ...node(district),
      subdistricts: subdistrictsByDistrict.get(district.id).map((subdistrict) => ({
        ...node(subdistrict),
        postalCodeMain: subdistrict.postalCodeMain,
        postalCodes: codesBySubdistrict.get(subdistrict.id).map((row) => row.postalCode)
      }))
    }))
  }));
}
