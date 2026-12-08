import { describe, expect, it } from 'vitest';
import { PLACES, findPlace, searchPlaces } from '@/lib/places';

const names = (query: string, limit?: number) => searchPlaces(query, limit).map((p) => p.name);

describe('PLACES catalogue', () => {
  it('has unique names', () => {
    const lowered = PLACES.map((p) => p.name.toLowerCase());
    expect(new Set(lowered).size).toBe(PLACES.length);
  });

  it('has valid coordinates and non empty labels', () => {
    for (const place of PLACES) {
      expect(place.name.trim()).toBe(place.name);
      expect(place.name.length).toBeGreaterThan(0);
      expect(place.region.length).toBeGreaterThan(0);
      expect(place.lat).toBeGreaterThanOrEqual(-90);
      expect(place.lat).toBeLessThanOrEqual(90);
      expect(place.lng).toBeGreaterThanOrEqual(-180);
      expect(place.lng).toBeLessThanOrEqual(180);
    }
  });
});

describe('searchPlaces', () => {
  it('returns nothing for an empty or blank query', () => {
    expect(searchPlaces('')).toEqual([]);
    expect(searchPlaces('   ')).toEqual([]);
  });

  it('matches case insensitively and trims the query', () => {
    expect(names('goa')[0]).toBe('Goa');
    expect(names('GOA')[0]).toBe('Goa');
    expect(names('  gOa  ')[0]).toBe('Goa');
  });

  it('ranks prefix matches ahead of substring matches', () => {
    const result = names('pu', 20);
    const prefixCount = result.filter((n) => n.toLowerCase().startsWith('pu')).length;
    expect(prefixCount).toBeGreaterThan(0);
    expect(result.slice(0, prefixCount).every((n) => n.toLowerCase().startsWith('pu'))).toBe(true);
    expect(result.slice(prefixCount).every((n) => !n.toLowerCase().startsWith('pu'))).toBe(true);
    expect(result).toContain('Pune');
    expect(result).toContain('Jaipur');
    expect(result.indexOf('Pune')).toBeLessThan(result.indexOf('Jaipur'));
  });

  it('keeps catalogue order within each group', () => {
    expect(names('ja')).toEqual(['Jaipur', 'Jaisalmer', 'Ahmedabad', 'Udaipur', 'Jodhpur', 'Ajmer']);
    expect(names('ja', 2)).toEqual(['Jaipur', 'Jaisalmer']);
  });

  it('matches on region names', () => {
    const kerala = searchPlaces('kerala', 10);
    expect(kerala.map((p) => p.name)).toEqual(['Kochi', 'Munnar', 'Alleppey', 'Varkala']);
    expect(kerala.every((p) => p.region === 'Kerala')).toBe(true);
  });

  it('matches a query spanning the name and the region', () => {
    expect(names('pune maha')).toEqual(['Pune']);
  });

  it('applies the default limit of six and a custom limit', () => {
    expect(searchPlaces('rajasthan')).toHaveLength(6);
    expect(searchPlaces('rajasthan', 20)).toHaveLength(PLACES.filter((p) => p.region === 'Rajasthan').length);
    expect(searchPlaces('a', 3)).toHaveLength(3);
    expect(searchPlaces('a', 0)).toEqual([]);
  });

  it('returns nothing when no place matches', () => {
    expect(searchPlaces('atlantis')).toEqual([]);
  });
});

describe('findPlace', () => {
  it('finds an exact name ignoring case and surrounding spaces', () => {
    expect(findPlace('Mumbai')?.region).toBe('Maharashtra');
    expect(findPlace('  mount abu ')?.name).toBe('Mount Abu');
    expect(findPlace('PORT BLAIR')).toEqual({ name: 'Port Blair', region: 'Andaman and Nicobar', lat: 11.6234, lng: 92.7265 });
  });

  it('does not match partial names or regions', () => {
    expect(findPlace('Mum')).toBeNull();
    expect(findPlace('Kerala')).toBeNull();
    expect(findPlace('')).toBeNull();
  });
});
