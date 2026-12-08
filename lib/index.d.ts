/** All codes are strings: DOPA codes have 2, 4 or 6 digits, postal codes have 5. */

export interface Province {
  id: string;
  name: string;
  nameEn: string;
  slug: string;
  region: string;
  regionFourGroups: string;
  regionTourism: string;
  regionMetropolitan: string;
}

export interface District {
  id: string;
  provinceId: string;
  name: string;
  nameEn: string;
  nameFull: string;
  nameFullEn: string;
  slug: string;
}

export interface Subdistrict {
  id: string;
  districtId: string;
  provinceId: string;
  name: string;
  nameEn: string;
  nameFull: string;
  nameFullEn: string;
  slug: string;
  /** Unique `province/district/subdistrict` path. */
  fullSlug: string;
  postalCodeMain: string;
}

export interface PostalCode {
  subdistrictId: string;
  postalCode: string;
  isMain: boolean;
}

export interface PostalCodeMatch {
  postalCode: string;
  isMain: boolean;
  subdistrict: Subdistrict;
  district: District;
  province: Province;
}

export const provinces: Province[];
export const districts: District[];
export const subdistricts: Subdistrict[];
export const postalCodes: PostalCode[];

export function getProvince(id: string | number): Province | undefined;
export function getDistrict(id: string | number): District | undefined;
export function getSubdistrict(id: string | number): Subdistrict | undefined;
export function getDistricts(provinceId: string | number): District[];
export function getSubdistricts(districtId: string | number): Subdistrict[];
export function getPostalCodes(subdistrictId: string | number): string[];
export function findByPostalCode(postalCode: string | number): PostalCodeMatch[];
