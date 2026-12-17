export type LineItem = {
  id: number;
  description: string;
  quantity: string;
  rate: string;
};

// Round each charge half up, so the displayed lines always add up to the subtotal.
function multiply(amount: number, factor: number, scale: number) {
  const units = Math.round(factor * scale);
  if (!Number.isSafeInteger(units) || !Number.isSafeInteger(amount)) return NaN;
  return Number((BigInt(amount) * BigInt(units) + BigInt(scale / 2)) / BigInt(scale));
}

export function invoiceTotals(
  items: Pick<LineItem, "quantity" | "rate">[],
  discountPercent: string,
  taxPercent: string,
  digits: number,
) {
  const scale = 10 ** digits;
  const lines = items.map(({ quantity, rate }) =>
    multiply(Math.round(Number(rate) * scale), Number(quantity), 1000),
  );
  const subtotal = lines.reduce((sum, line) => sum + line, 0);
  const discount = multiply(subtotal, Number(discountPercent) / 100, 10000);
  const tax = multiply(subtotal - discount, Number(taxPercent) / 100, 10000);
  return { lines, subtotal, discount, tax, total: subtotal - discount + tax };
}
