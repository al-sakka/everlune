/** 19900 → "199 EGP", 17910 → "179.10 EGP". */
export const money = (amount: number, currency: string) =>
  `${new Intl.NumberFormat('en', {
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100)} ${currency}`;
