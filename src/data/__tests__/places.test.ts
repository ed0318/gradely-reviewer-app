import { describe, expect, it } from 'vitest';
import { findPlace, placeLine, searchPlaces } from '../places';

describe('Places (PSGC)', () => {
  it('finds a city by its code, with Metro Manila standing in for a province', () => {
    expect(findPlace('1381600000')).toEqual({
      code: '1381600000',
      city: 'Valenzuela City',
      province: null,
      region: 'National Capital Region (NCR)',
    });
    expect(placeLine(findPlace('1381600000'))).toBe('Valenzuela City, Metro Manila');
    expect(findPlace(null)).toBeNull();
    expect(findPlace('0000000000')).toBeNull();
  });

  it('puts a highly urbanized city in the province it is in', () => {
    expect(placeLine(findPlace('0730600000'))).toBe('Cebu City, Cebu');
    expect(placeLine(findPlace('1130700000'))).toBe('Davao City, Davao del Sur');
  });

  it('searches by either spelling, without accents, and by province', () => {
    expect(searchPlaces('valen').map((p) => p.city)).toContain('Valenzuela City');
    expect(searchPlaces('city of valenzuela')[0].city).toBe('Valenzuela City');
    expect(searchPlaces('paranaque')[0].city).toBe('Parañaque City');
    const sanJose = searchPlaces('san jose batangas');
    expect(sanJose).toHaveLength(1);
    expect(sanJose[0].province).toBe('Batangas');
  });

  it('offers nothing until two letters are typed, and never more than asked', () => {
    expect(searchPlaces('')).toEqual([]);
    expect(searchPlaces('v')).toEqual([]);
    expect(searchPlaces('san', 5)).toHaveLength(5);
  });

  it('gives the city sheet the whole country before anything is typed, and narrows from the first letter', () => {
    const everything = searchPlaces('', Infinity, { all: true });
    expect(everything.length).toBeGreaterThan(1500);
    expect(new Set(everything.map((p) => p.code)).size).toBe(everything.length);
    const v = searchPlaces('v', Infinity, { all: true });
    expect(v.length).toBeGreaterThan(0);
    expect(v.length).toBeLessThan(everything.length);
    expect(searchPlaces('valenzuela', Infinity, { all: true })[0].city).toBe('Valenzuela City');
  });

  it('lists places A–Z by city name, before and while searching', () => {
    const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const isAToZ = (list: Array<{ city: string }>) => list.every((p, i) => i === 0 || fold(list[i - 1].city) <= fold(p.city));
    const everything = searchPlaces('', Infinity, { all: true });
    expect(isAToZ(everything)).toBe(true);
    expect(fold(everything[0].city).startsWith('a')).toBe(true);
    const sanJoses = searchPlaces('san jose', Infinity, { all: true }).filter((p) => p.city === 'San Jose');
    expect(sanJoses.length).toBeGreaterThan(1);
    expect(isAToZ(searchPlaces('valen', Infinity, { all: true }).slice(0, 3))).toBe(true);
  });
});
