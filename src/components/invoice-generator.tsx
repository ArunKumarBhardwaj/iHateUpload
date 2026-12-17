"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Plus, Printer, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { invoiceTotals, type LineItem } from "@/lib/invoice/invoice";

const currencies = Intl.supportedValuesOf?.("currency") ?? ["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"];
const field = "block min-w-0 space-y-1.5 text-sm font-medium";
const area = "block w-full resize-y rounded-lg border border-input px-3 py-2 text-base font-normal outline-ring md:text-sm";
const blank = { description: "", quantity: "1", rate: "" };
const subscribe = () => () => {};

function localDate(days: number, from?: string) {
  const date = from ? new Date(from + "T12:00:00") : new Date();
  date.setDate(date.getDate() + days);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function Details({ label, hint }: { label: string; hint: string }) {
  const [value, setValue] = useState("");
  return (
    <label className={field + (!value.trim() ? " print:hidden" : "")}>
      <span>{label}</span>
      <textarea className={area} rows={4} placeholder={hint} value={value} onChange={e => setValue(e.target.value)} />
      <span className="hidden font-normal whitespace-pre-wrap print:block">{value}</span>
    </label>
  );
}

export function InvoiceGenerator() {
  return <BillingForm receipt={false} />;
}

export function ReceiptGenerator() {
  return <BillingForm receipt />;
}

function BillingForm({ receipt }: { receipt: boolean }) {
  const title = receipt ? "Receipt" : "Invoice";
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [paidStamp, setPaidStamp] = useState(true);
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [number, setNumber] = useState<string>();
  const [issued, setIssued] = useState<string>();
  const [due, setDue] = useState<string>();
  const [currency, setCurrency] = useState("USD");
  const [items, setItems] = useState<LineItem[]>([{ ...blank, id: 1 }]);
  const nextId = useRef(2);
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");

  const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  const totals = invoiceTotals(items, discount, tax, digits);
  const money = (amount: number) => Number.isSafeInteger(amount) ? formatter.format(amount / 10 ** digits) : "—";
  const documentNumber = number ?? (mounted ? `${receipt ? "RCT" : "INV"}-${localDate(0).slice(0, 4)}-001` : "");
  const issueDate = issued ?? (mounted ? localDate(0) : "");
  const dueDate = due ?? (mounted ? localDate(14, issueDate) : "");
  function update(id: number, patch: Partial<LineItem>) {
    setItems(items.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  return (
    <form id="invoice" className="float mx-auto max-w-5xl space-y-6 rounded-3xl p-4 max-[360px]:px-3 text-sm tabular-nums sm:p-8"
      onSubmit={event => { event.preventDefault(); window.print(); }}>
      <style>{`
        @media print {
          @page { margin: 16mm; }
          body:has(#invoice), body *:has(#invoice) { display: contents !important; }
          body:has(#invoice) *:not(:has(#invoice), #invoice, #invoice *) { display: none !important; }
          html:has(#invoice), body:has(#invoice) { background: white; }
          #invoice { padding: 0; border-radius: 0; box-shadow: none; border: none; overflow-wrap: anywhere; }
          #invoice :is(input, textarea, select, button) { display: none; }
          #invoice > div, #invoice fieldset { break-inside: avoid; }
        }
      `}</style>
      <div className="grid grid-cols-2 gap-3 border-b pb-6 md:grid-cols-4 print:grid-cols-4">
        <h2 className="col-span-full text-3xl font-bold">
          {title}
          {receipt && paidStamp && <span className="ml-4 inline-block -rotate-6 rounded-md border-2 border-current px-3 py-1 align-middle text-base tracking-widest text-emerald-700">PAID</span>}
        </h2>
        <label className={field}>
          <span>{title} number</span>
          <Input required className="h-10 px-1.5 text-sm" value={documentNumber} onChange={e => setNumber(e.target.value)} />
          <span className="hidden print:block">{documentNumber}</span>
        </label>
        <label className={field}>
          <span>Currency</span>
          <select className="block h-10 w-full rounded-lg border border-input px-2" value={currency} onChange={e => setCurrency(e.target.value)}>
            {(mounted ? currencies : ["USD"]).map(code => <option key={code}>{code}</option>)}
          </select>
          <span className="hidden print:block">{currency}</span>
        </label>
        <label className={field}>
          <span>{receipt ? "Payment date" : "Issue date"}</span>
          <Input className="h-10 px-1.5 text-sm" required type="date" value={issueDate} onChange={e => setIssued(e.target.value)} />
          <span className="hidden print:block">{issueDate}</span>
        </label>
        {receipt ? (
          <label className={field}>
            <span>Payment method</span>
            <select className="block h-10 w-full rounded-lg border border-input px-2" value={method}
              onChange={e => setMethod(e.target.value)}>
              {["Cash", "Card", "Bank transfer", "UPI", "Cheque", "Other"].map(type => <option key={type}>{type}</option>)}
            </select>
            <span className="hidden print:block">{method}</span>
          </label>
        ) : (
          <label className={field}>
            <span>Due date</span>
            <Input className="h-10 px-1.5 text-sm" type="date" min={issueDate} value={dueDate} onChange={e => setDue(e.target.value)} />
            <span className="hidden print:block">{dueDate || "On receipt"}</span>
          </label>
        )}
        {receipt && (
          <>
            <label className={field + " col-span-2" + (reference.trim() ? "" : " print:hidden")}>
              <span>Payment reference (optional)</span>
              <Input className="h-10" value={reference} onChange={e => setReference(e.target.value)}
                placeholder="Transaction ID or cheque number" />
              <span className="hidden print:block">{reference}</span>
            </label>
            <label className="col-span-2 flex items-center gap-2 print:hidden">
              <input type="checkbox" checked={paidStamp} onChange={e => setPaidStamp(e.target.checked)} />
              Show paid stamp
            </label>
          </>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
        <Details label="From" hint="Your business name, address and contact details" />
        <Details label={receipt ? "Received from" : "Bill to"} hint="Client name, address and contact details" />
      </div>
      <section>
        <h3 className="mb-2 font-display text-xl font-bold print:hidden">Line items</h3>
        {items.map((item, i) => (
          <fieldset key={item.id} className="grid min-w-0 grid-cols-[1fr_1.25fr_minmax(0,1.2fr)] items-end gap-2 border-b py-3 md:grid-cols-[minmax(0,1fr)_6rem_8rem_9rem_2.5rem] print:grid-cols-[minmax(0,1fr)_12%_22%_24%]">
            <legend className="sr-only print:hidden">Item {i + 1}</legend>
            <label className={field + " col-span-2 md:col-span-1 print:col-span-1"}>
              <span className={i ? "md:sr-only print:sr-only" : ""}>Description</span>
              <Input required className="h-10" placeholder="Product or service" value={item.description} onChange={e => update(item.id, { description: e.target.value })} />
              <span className="hidden font-normal print:block">{item.description}</span>
            </label>
            <label className={field + " text-right"}>
              <span className={i ? "md:sr-only print:sr-only" : ""}>Quantity</span>
              <Input required className="h-10 px-1.5 text-right" type="number" min="0.001" step="0.001" inputMode="decimal" value={item.quantity} onChange={e => update(item.id, { quantity: e.target.value })} />
              <span className="hidden font-normal print:block">{item.quantity}</span>
            </label>
            <label className={field + " text-right"}>
              <span className={i ? "md:sr-only print:sr-only" : ""}>Unit price</span>
              <Input required className="h-10 px-1.5 text-right" type="number" min="0" step={1 / 10 ** digits} inputMode="decimal" placeholder="0" value={item.rate} onChange={e => update(item.id, { rate: e.target.value })} />
              <span className="hidden font-normal print:block">{money(Math.round(Number(item.rate) * 10 ** digits))}</span>
            </label>
            <div className="min-w-0 space-y-1.5 text-right font-medium">
              <span className={i ? "md:sr-only print:sr-only" : ""}>Amount</span>
              <div className="flex min-h-10 items-center justify-end wrap-anywhere print:min-h-0">{money(totals.lines[i])}</div>
            </div>
            <Button type="button" variant="ghost" size="icon-lg" className="col-start-3 row-start-1 size-10 justify-self-end text-muted-foreground hover:text-destructive md:col-start-auto md:row-start-auto"
              aria-label={`Remove item ${i + 1}`} disabled={items.length === 1} onClick={() => setItems(items.filter(row => row.id !== item.id))}>
              <Trash2 />
            </Button>
          </fieldset>
        ))}
        <Button type="button" variant="outline" className="mt-3 h-10" onClick={() => setItems([...items, { ...blank, id: nextId.current++ }])}>
          <Plus /> Add item
        </Button>
      </section>
      <div className="grid gap-6 md:grid-cols-2 md:gap-12 print:grid-cols-2">
        {receipt ? (
          <Details label="Notes" hint="Return policy or a thank-you message" />
        ) : (
          <Details label="Notes and payment details" hint="How to pay, bank details or a message for your client" />
        )}
        <div className="min-w-0 space-y-3 wrap-anywhere print:col-start-2">
          <div className="flex justify-between gap-2"><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
          {[
            { label: "Discount", value: discount, set: setDiscount, amount: -totals.discount },
            { label: "Tax", value: tax, set: setTax, amount: totals.tax },
          ].map(({ label, value, set, amount }) => (
            <div key={label} className={"flex items-center justify-between gap-2" + (!Number(value) ? " print:hidden" : "")}>
              <label className="flex items-center gap-1">
                {label}
                <Input type="number" className="ml-1 h-9 w-20 text-right" min="0" max="100" step="0.01" inputMode="decimal" value={value} onChange={e => set(e.target.value)} />
                <span className="hidden print:inline">{value}</span>%
              </label>
              <span>{money(amount || 0)}</span>
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-2 border-t-2 border-signal pt-3 font-display text-xl font-bold">
            <span>{receipt ? "Total paid" : "Total due"}</span>
            <output aria-live="polite">{money(totals.total)}</output>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center justify-end gap-3 border-t pt-5 sm:flex-row print:hidden">
        {Number.isSafeInteger(totals.total) ? (
          <p className="text-muted-foreground">Choose “Save as PDF” in the print dialog to keep a copy.</p>
        ) : (
          <p role="alert" className="text-destructive">Reduce the quantities or prices to calculate a precise total.</p>
        )}
        <Button type="submit" disabled={!Number.isSafeInteger(totals.total)} className="h-11 w-full px-5 sm:w-auto"><Printer /> Print or save PDF</Button>
      </div>
    </form>
  );
}
