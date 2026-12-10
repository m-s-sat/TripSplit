import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import {
  accountTripMessage,
  expiryText,
  firstName,
  formatCountdown,
  isAccountMissing,
  isEmailTaken,
  movedTripsMessage,
  passwordHint,
  splitApiError,
  welcomeMessage,
} from '@/lib/authFlow';
import { DEFAULT_GTM_ID, gtmBootstrap, gtmNoscriptUrl, resolveGtmId, trackEvent } from '@/lib/analytics';
import { googleAccountsId, googleButtonWidth } from '@/lib/google';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('splitApiError', () => {
  it('keeps only the fields the form shows', () => {
    const error = new ApiError(422, 'VALIDATION', 'Check the form', { email: 'Taken', other: 'Hidden' });
    expect(splitApiError(error, ['email', 'password'])).toEqual({ fields: { email: 'Taken' }, message: null });
  });

  it('falls back to the message when no visible field matches', () => {
    const error = new ApiError(401, 'UNAUTHORIZED', 'Wrong username or password', { other: 'Hidden' });
    expect(splitApiError(error, ['identifier'])).toEqual({ fields: {}, message: 'Wrong username or password' });
  });

  it('handles errors that are not from the API', () => {
    expect(splitApiError(new TypeError('boom'), ['email'])).toEqual({ fields: {}, message: 'boom' });
  });
});

describe('error checks', () => {
  it('detects a missing account', () => {
    expect(isAccountMissing(new ApiError(404, 'ACCOUNT_NOT_FOUND', 'No account'))).toBe(true);
    expect(isAccountMissing(new ApiError(404, 'NOT_FOUND', 'No trip'))).toBe(false);
    expect(isAccountMissing(new Error('ACCOUNT_NOT_FOUND'))).toBe(false);
  });

  it('detects an email that already has an account', () => {
    expect(isEmailTaken(new ApiError(409, 'CONFLICT', 'Taken', { email: 'Already registered' }))).toBe(true);
    expect(isEmailTaken(new ApiError(409, 'CONFLICT', 'Taken', { username: 'Taken' }))).toBe(false);
    expect(isEmailTaken(new ApiError(422, 'VALIDATION', 'Bad', { email: 'Invalid' }))).toBe(false);
  });
});

describe('copy helpers', () => {
  it('describes merged trips', () => {
    expect(movedTripsMessage(0)).toBeNull();
    expect(movedTripsMessage(1)).toBe('Moved 1 trip from this device into your account');
    expect(movedTripsMessage(3)).toBe('Moved 3 trips from this device into your account');
  });

  it('hints at password rules while typing', () => {
    expect(passwordHint('')).toBe('At least 8 characters, mixing letters and numbers');
    expect(passwordHint('short1')).toBe('Use at least 8 characters');
    expect(passwordHint('lettersonly')).toBe('Mix letters and numbers');
    expect(passwordHint('trip2026')).toBe('Strong enough');
  });

  it('formats countdowns and expiry times', () => {
    expect(formatCountdown(0)).toBe('0:00');
    expect(formatCountdown(9)).toBe('0:09');
    expect(formatCountdown(75)).toBe('1:15');
    expect(formatCountdown(-4)).toBe('0:00');
    expect(expiryText(600)).toBe('It expires in 10 minutes.');
    expect(expiryText(30)).toBe('It expires in 1 minute.');
  });

  it('greets people by first name', () => {
    expect(firstName('  Riya Sen ')).toBe('Riya');
    expect(welcomeMessage('Riya Sen')).toBe('Welcome to TripSplit, Riya');
    expect(welcomeMessage('   ')).toBe('Welcome to TripSplit');
  });

  it('describes account trip events', () => {
    const base = { tripId: 't1', tripName: 'Goa Getaway' };
    expect(accountTripMessage({ ...base, change: 'ADDED', byName: 'Aman' })).toBe('Aman added you to Goa Getaway');
    expect(accountTripMessage({ ...base, change: 'ADDED', byName: null })).toBe('You joined Goa Getaway');
    expect(accountTripMessage({ ...base, change: 'EXITED', byName: null })).toBe('You exited Goa Getaway');
    expect(accountTripMessage({ ...base, change: 'DELETED', byName: 'Aman' })).toBe('Goa Getaway was deleted');
  });
});

describe('analytics', () => {
  it('validates the tag manager id', () => {
    expect(resolveGtmId(undefined)).toBe(DEFAULT_GTM_ID);
    expect(resolveGtmId(' gtm-abc123 ')).toBe('GTM-ABC123');
    expect(resolveGtmId("GTM-1');alert(1)//")).toBe(DEFAULT_GTM_ID);
  });

  it('builds the bootstrap and noscript URLs', () => {
    const script = gtmBootstrap('GTM-5VZJQS6H');
    expect(script).toContain('window.dataLayer=window.dataLayer||[]');
    expect(script).toContain("window.gtag('js',new Date())");
    expect(script).toContain("'gtm.start':Date.now(),event:'gtm.js'");
    expect(script).toContain('"https://www.googletagmanager.com/gtm.js?id=GTM-5VZJQS6H"');
    expect(gtmNoscriptUrl('GTM-5VZJQS6H')).toBe('https://www.googletagmanager.com/ns.html?id=GTM-5VZJQS6H');
  });

  it('pushes events only in the browser', () => {
    expect(() => trackEvent('login')).not.toThrow();
    const fakeWindow: { dataLayer?: Array<Record<string, unknown> | IArguments> } = {};
    vi.stubGlobal('window', fakeWindow);
    trackEvent('sign_up', { method: 'google' });
    trackEvent('login', { method: 'password' });
    expect(fakeWindow.dataLayer).toEqual([
      { event: 'sign_up', method: 'google' },
      { event: 'login', method: 'password' },
    ]);
  });
});

describe('google identity helpers', () => {
  it('clamps the button width to what Google allows', () => {
    expect(googleButtonWidth(120)).toBe(200);
    expect(googleButtonWidth(312.4)).toBe(312);
    expect(googleButtonWidth(900)).toBe(400);
  });

  it('finds no Google client outside the browser', () => {
    expect(googleAccountsId()).toBeNull();
  });
});
