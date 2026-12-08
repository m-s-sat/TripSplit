import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTripSchema } from '@tripsplit/shared';
import { COMMON_TIME_ZONES, browserTimeZone, issuesToFields } from '@/lib/forms';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('issuesToFields', () => {
  it('maps each issue path to a dotted field key', () => {
    expect(
      issuesToFields([
        { path: ['name'], message: 'Name is required' },
        { path: ['participants', 2, 'weight'], message: 'Weight must be positive' },
      ]),
    ).toEqual({ name: 'Name is required', 'participants.2.weight': 'Weight must be positive' });
  });

  it('keeps only the first message for a field', () => {
    expect(
      issuesToFields([
        { path: ['name'], message: 'first' },
        { path: ['name'], message: 'second' },
      ]),
    ).toEqual({ name: 'first' });
  });

  it('files root level issues under form', () => {
    expect(issuesToFields([{ path: [], message: 'End date must be on or after the start date' }])).toEqual({
      form: 'End date must be on or after the start date',
    });
  });

  it('returns an empty object when there are no issues', () => {
    expect(issuesToFields([])).toEqual({});
  });

  it('turns shared zod schema issues into per field messages', () => {
    const parsed = createTripSchema.safeParse({
      name: '  ',
      originLabel: 'Mumbai',
      destinationLabel: 'Goa',
      startDate: '2026-12-17',
      endDate: '2026-12-12',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const fields = issuesToFields(parsed.error.issues.map((issue) => ({ path: issue.path.map(String), message: issue.message })));
    expect(fields.name).toBe('Required');
    expect(Object.keys(fields)).not.toContain('originLabel');
  });
});

describe('COMMON_TIME_ZONES', () => {
  it('lists unique, valid IANA zones with India first', () => {
    expect(COMMON_TIME_ZONES[0]).toBe('Asia/Kolkata');
    expect(new Set(COMMON_TIME_ZONES).size).toBe(COMMON_TIME_ZONES.length);
    for (const timeZone of COMMON_TIME_ZONES) {
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone })).not.toThrow();
    }
  });
});

describe('browserTimeZone', () => {
  it('returns the runtime time zone when available', () => {
    expect(browserTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('falls back to Asia/Kolkata when the zone is empty', () => {
    const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC' });
    const options = formatter.resolvedOptions();
    vi.spyOn(formatter, 'resolvedOptions').mockReturnValue({ ...options, timeZone: '' });
    vi.spyOn(Intl, 'DateTimeFormat').mockReturnValue(formatter);
    expect(browserTimeZone()).toBe('Asia/Kolkata');
  });

  it('falls back to Asia/Kolkata when Intl throws', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new RangeError('unsupported');
    });
    expect(browserTimeZone()).toBe('Asia/Kolkata');
  });
});
