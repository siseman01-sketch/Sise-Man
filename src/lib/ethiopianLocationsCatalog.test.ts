import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ETHIOPIA_LOCATION_CATALOG,
  autoFillEthiopianLocation,
  findMissingCatalogLocations,
  normalizeWoredaPair,
  searchEthiopianCatalog,
} from './ethiopianLocationsCatalog.ts';

test('normalizeWoredaPair converts numeric and single-language woreda inputs to bilingual Woreda XX', () => {
  assert.deepEqual(normalizeWoredaPair('5', null), {
    woredaEn: 'Woreda 05',
    woredaAm: 'ወረዳ 05',
  });
  assert.deepEqual(normalizeWoredaPair('ወረዳ 12', ''), {
    woredaEn: 'Woreda 12',
    woredaAm: 'ወረዳ 12',
  });
  assert.deepEqual(normalizeWoredaPair('', 'Woreda 7'), {
    woredaEn: 'Woreda 07',
    woredaAm: 'ወረዳ 07',
  });
});

test('autoFillEthiopianLocation auto-fills region, bilingual city, sub-city, and woreda from Amharic or English input', () => {
  const fromAmharic = autoFillEthiopianLocation({ cityAm: 'ደሴ' });
  assert.equal(fromAmharic.matchedFromCatalog, true);
  assert.equal(fromAmharic.cityEn, 'Dessie');
  assert.equal(fromAmharic.regionEn, 'Amhara');
  assert.equal(fromAmharic.regionAm, 'አማራ');
  assert.equal(fromAmharic.subCityEn, 'Buanbua Wuha');
  assert.equal(fromAmharic.woredaEn, 'Woreda 04');

  const fromSubCityAndWoreda = autoFillEthiopianLocation({
    subCityEn: 'Lemi Kura',
    woredaAm: '11',
  });
  assert.equal(fromSubCityAndWoreda.cityEn, 'Addis Ababa');
  assert.equal(fromSubCityAndWoreda.subCityAm, 'ለሚ ኩራ');
  assert.equal(fromSubCityAndWoreda.woredaEn, 'Woreda 11');
  assert.equal(fromSubCityAndWoreda.woredaAm, 'ወረዳ 11');
});

test('searchEthiopianCatalog searches across Amharic, English, regions, sub-cities, and woredas', () => {
  const hitsAm = searchEthiopianCatalog('ጅግጅጋ');
  assert.equal(hitsAm.length, 1);
  assert.equal(hitsAm[0].cityEn, 'Jigjiga');

  const hitsAddis = searchEthiopianCatalog('', 'Addis Ababa');
  assert.equal(hitsAddis.length, 11);
});

test('findMissingCatalogLocations skips already registered locations and returns only missing presets', () => {
  const missingAll = findMissingCatalogLocations([]);
  assert.equal(missingAll.length, ETHIOPIA_LOCATION_CATALOG.length);

  const existing = [
    { code: 'et-aa-bole', cityEn: 'Addis Ababa', subCityEn: 'Bole', woredaEn: 'Woreda 03' },
    { code: 'custom-code', cityEn: 'Dessie', subCityEn: 'Buanbua Wuha', woredaEn: 'Woreda 04' },
  ];
  const remaining = findMissingCatalogLocations(existing);
  assert.equal(remaining.length, ETHIOPIA_LOCATION_CATALOG.length - 2);
  assert.equal(remaining.some((r) => r.cityEn === 'Dessie'), false);
});
