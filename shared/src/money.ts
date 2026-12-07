export const CURRENCIES = {
  INR: { decimals: 2, label: 'Indian rupee' },
  USD: { decimals: 2, label: 'US dollar' },
  EUR: { decimals: 2, label: 'Euro' },
  GBP: { decimals: 2, label: 'British pound' },
  AED: { decimals: 2, label: 'UAE dirham' },
  SGD: { decimals: 2, label: 'Singapore dollar' },
  THB: { decimals: 2, label: 'Thai baht' },
  AUD: { decimals: 2, label: 'Australian dollar' },
  JPY: { decimals: 0, label: 'Japanese yen' },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function currencyDecimals(code: string): number {
  const entry = (CURRENCIES as Record<string, { decimals: number }>)[code];
  return entry ? entry.decimals : 2;
}

export function parseAmountToMinor(input: string, decimals = 2): number | null {
  const cleaned = input.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d*)?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  if (frac.length > decimals) return null;
  const scale = 10 ** decimals;
  const minor = Number(whole) * scale + Number(frac.padEnd(decimals, '0') || '0');
  if (!Number.isSafeInteger(minor)) return null;
  return minor;
}

export function minorToInput(minor: number, decimals = 2): string {
  if (decimals === 0) return String(minor);
  const scale = 10 ** decimals;
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / scale);
  const frac = abs % scale;
  return frac === 0 ? `${sign}${whole}` : `${sign}${whole}.${String(frac).padStart(decimals, '0')}`;
}

export interface FormatOptions {
  signed?: boolean;
  compact?: boolean;
}

export function formatMoney(minor: number, currency: string, options: FormatOptions = {}): string {
  const decimals = currencyDecimals(currency);
  const scale = 10 ** decimals;
  const abs = Math.abs(minor);
  const hasFraction = abs % scale !== 0;
  let body: string;
  if (options.compact && abs >= 1000 * scale) {
    body = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(abs / scale);
  } else {
    body = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: hasFraction ? decimals : 0,
      maximumFractionDigits: decimals,
    }).format(abs / scale);
  }
  if (minor < 0) return `−${body}`;
  if (options.signed && minor > 0) return `+${body}`;
  return body;
}
