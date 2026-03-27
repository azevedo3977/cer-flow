export const CURRENCIES = {
  CHF: { symbol: 'CHF', name: 'Franc suisse', position: 'after' },
  EUR: { symbol: 'EUR', name: 'Euro', position: 'after' },
  USD: { symbol: 'USD', name: 'Dollar americain', position: 'before' },
  GBP: { symbol: 'GBP', name: 'Livre sterling', position: 'before' },
} as const;

export type Currency = keyof typeof CURRENCIES;

export function formatCurrency(amount: number, currency: Currency = 'CHF'): string {
  const currencyInfo = CURRENCIES[currency];
  const formatted = amount.toFixed(2);

  if (currencyInfo.position === 'before') {
    return `${currencyInfo.symbol} ${formatted}`;
  }
  return `${formatted} ${currencyInfo.symbol}`;
}

export function getCurrencySymbol(currency: Currency = 'CHF'): string {
  return CURRENCIES[currency].symbol;
}

export function getCurrencyName(currency: Currency = 'CHF'): string {
  return CURRENCIES[currency].name;
}
