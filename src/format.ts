import type { Currency } from './engine';

/** USD is the default; INR reuses the exact same numeric values (no FX conversion). */
export function currencySymbol(currency: Currency): string {
  return currency === 'USD' ? '$' : '₹';
}

export function formatMoney(value: number, currency: Currency, options: { signed?: boolean } = {}): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  const negative = rounded < 0;
  const prefix = negative ? '-' : options.signed && rounded > 0 ? '+' : '';
  return `${prefix}${currencySymbol(currency)}${abs}`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatFactor(value: number, digits = 3): string {
  return value.toFixed(digits);
}

export function formatSigned(value: number, digits = 3): string {
  if (Math.abs(value) < 1e-9) return (0).toFixed(digits);
  return `${value > 0 ? '+' : '-'}${Math.abs(value).toFixed(digits)}`;
}

export function formatSignedPct(value: number): string {
  if (Math.abs(value) < 1e-9) return '0.00%';
  return `${value > 0 ? '+' : '-'}${Math.abs(value).toFixed(2)}%`;
}

export function formatIsoDate(iso: string): string {
  return iso.slice(0, 10);
}

export function formatIsoDateTime(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

export function formatUtcTimestamp(date: Date): string {
  return `${date.toISOString().slice(0, 10)} ${date.toISOString().slice(11, 19)} UTC`;
}

export function formatCompactHash(hash: string, head = 10, tail = 6): string {
  if (hash.length <= head + tail + 1) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}
