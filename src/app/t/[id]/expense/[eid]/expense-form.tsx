"use client";

import { useState, useTransition } from "react";
import { saveExpense } from "@/app/actions";
import { CATEGORIES } from "@/lib/constants";
import { computeShares, formatCents, toCents, toWeights, type SplitType } from "@/lib/money";
import type { TripData } from "@/lib/trip";

const SPLITS: { type: SplitType; label: string; hint: string }[] = [
  { type: "equal", label: "Equally", hint: "Tick who shares this cost." },
  { type: "exact", label: "Exact amounts", hint: "Enter how much each person owes." },
  { type: "percent", label: "Percentages", hint: "Percentages must add up to 100." },
  { type: "shares", label: "Shares", hint: "E.g. 2 for someone who had twice as much." },
];

type Expense = TripData["expenses"][number];

// Stored weight -> what the input box should show (exact weights are stored in cents).
const shown = (type: string, weight: number) => (type === "exact" ? (weight / 100).toFixed(2) : type === "equal" ? "1" : String(weight));

export function ExpenseForm({ tripId, currency, members, expense }: { tripId: string; currency: string; members: TripData["members"]; expense: Expense | null }) {
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(expense ? (expense.amountCents / 100).toFixed(2) : "");
  const [category, setCategory] = useState(expense?.category ?? "food");
  const [date, setDate] = useState(expense?.date ?? new Date().toLocaleDateString("en-CA")); // en-CA = YYYY-MM-DD in local time
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? members[0]?.id);
  const [splitType, setSplitType] = useState<SplitType>((expense?.splitType as SplitType) ?? "equal");
  const [values, setValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      members.map((m) => {
        const s = expense?.shares.find((s) => s.memberId === m.id);
        return [m.id, expense ? (s ? shown(expense.splitType, s.weight) : "") : "1"];
      }),
    ),
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const changeSplit = (t: SplitType) => {
    setSplitType(t);
    setValues(Object.fromEntries(members.map((m) => [m.id, t === "equal" ? "1" : ""])));
  };

  const list = members.map((m) => ({ memberId: m.id, value: values[m.id] ?? "" }));
  const total = toCents(amount);
  const preview = total ? computeShares(total, splitType, toWeights(splitType, list)) : null;
  const shareOf = (id: number) => (preview && "shares" in preview ? preview.shares.find((s) => s.memberId === id)?.cents : undefined);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const res = await saveExpense(tripId, expense?.id ?? null, { description, amount, category, date, paidBy, splitType, values: list });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <label htmlFor="desc" className="label">Description</label>
        <input id="desc" required maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Dinner at the harbor" className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="amount" className="label">Amount ({currency})</label>
          <input id="amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="input tabular-nums" />
        </div>
        <div>
          <label htmlFor="date" className="label">Date</label>
          <input id="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="paidBy" className="label">Paid by</label>
          <select id="paidBy" value={paidBy} onChange={(e) => setPaidBy(Number(e.target.value))} className="input">
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" value={category} onChange={(e) => setCategory(e.target.value)} className="input capitalize">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="label">Split</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {SPLITS.map((s) => (
            <button
              key={s.type}
              type="button"
              role="radio"
              aria-checked={splitType === s.type}
              onClick={() => changeSplit(s.type)}
              className={`rounded-full border px-3 py-1 text-sm ${splitType === s.type ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-500">{SPLITS.find((s) => s.type === splitType)!.hint}</p>

        <ul className="mt-3 divide-y divide-slate-100">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              {splitType === "equal" ? (
                <label className="flex flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-emerald-600"
                    checked={!!values[m.id]}
                    onChange={(e) => setValues({ ...values, [m.id]: e.target.checked ? "1" : "" })}
                  />
                  {m.name}
                </label>
              ) : (
                <>
                  <label htmlFor={`v-${m.id}`} className="flex-1">{m.name}</label>
                  <input
                    id={`v-${m.id}`}
                    inputMode="decimal"
                    value={values[m.id] ?? ""}
                    onChange={(e) => setValues({ ...values, [m.id]: e.target.value })}
                    placeholder="0"
                    className="input w-28 text-right tabular-nums"
                  />
                  <span className="w-4 text-sm text-slate-500">{splitType === "percent" ? "%" : ""}</span>
                </>
              )}
              <span className="w-24 text-right text-sm tabular-nums text-slate-500">
                {shareOf(m.id) !== undefined ? formatCents(shareOf(m.id)!, currency) : "—"}
              </span>
            </li>
          ))}
        </ul>
        {preview && "error" in preview && <p className="mt-2 text-sm text-amber-700">{preview.error}</p>}
      </fieldset>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      )}
      <button disabled={pending} className="btn w-full sm:w-auto">
        {pending ? "Saving…" : expense ? "Save changes" : "Add expense"}
      </button>
    </form>
  );
}
