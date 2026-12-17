import { expect, test } from "bun:test";
import { invoiceTotals } from "./invoice";

test("rounds fractional quantities per line before discount and tax", () => {
  const items = [{ quantity: "0.5", rate: "2.01" }, { quantity: "3", rate: "0.33" }];
  expect(invoiceTotals(items, "10", "8.5", 2)).toEqual({
    lines: [101, 99], subtotal: 200, discount: 20, tax: 15, total: 195,
  });
});

test("respects zero and three decimal currencies", () => {
  expect(invoiceTotals([{ quantity: "1.5", rate: "7" }], "0", "0", 0).total).toBe(11);
  expect(invoiceTotals([{ quantity: "2", rate: "1.005" }], "0", "0", 3).total).toBe(2010);
});

test("a fully discounted invoice has no tax, and empty inputs add nothing", () => {
  expect(invoiceTotals([{ quantity: "1", rate: "99" }], "100", "20", 2).total).toBe(0);
  expect(invoiceTotals([{ quantity: "", rate: "" }], "", "", 2).total).toBe(0);
});
