import type { Language } from './language';

const CURRENCY_AR: Readonly<Record<string, string>> = { EGP: 'ج.م' };

/** 19900 → "199 EGP" or "199 ج.م", 17910 → "179.10 EGP". */
export const money = (amount: number, currency: string, language: Language) =>
  `${new Intl.NumberFormat('en', {
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100)} ${language === 'ar' ? (CURRENCY_AR[currency] ?? currency) : currency}`;
