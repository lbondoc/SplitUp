// Pure money logic. All amounts are integer cents to avoid float drift.

export type SplitType = "equal" | "exact" | "percent" | "shares";

/** "12.3" -> 1230. Returns null for anything that isn't a non-negative amount with ≤2 decimals. */
export function toCents(input: string): number | null {
  const m = input.trim().match(/^(\d+)(?:\.(\d{0,2}))?$/);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function formatCents(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

/** Turn the raw per-person form values into weights for computeShares. Bad input becomes NaN, which computeShares rejects. */
export function toWeights(type: SplitType, values: { memberId: number; value: string }[]) {
  return values.map(({ memberId, value }) => ({
    memberId,
    weight:
      type === "equal" ? (value ? 1 : 0)
      : type === "exact" ? (value.trim() ? toCents(value) ?? NaN : 0)
      : Number(value || 0),
  }));
}

/**
 * Split `total` cents among members. `weights` meaning depends on type:
 * equal: ignored (1 each) · exact: cents each · percent: % each (sum 100) · shares: relative weights.
 * Leftover cents from rounding go one each to the first members, so shares always sum to total.
 */
export function computeShares(
  total: number,
  type: SplitType,
  weights: { memberId: number; weight: number }[],
): { shares: { memberId: number; cents: number }[] } | { error: string } {
  const ws = weights.filter((w) => w.weight > 0);
  if (ws.length === 0) return { error: "Pick at least one person to split with." };
  if (weights.some((w) => !Number.isFinite(w.weight) || w.weight < 0))
    return { error: "Split values must be positive numbers." };

  if (type === "exact") {
    if (ws.some((w) => !Number.isInteger(w.weight))) return { error: "Exact amounts must be in whole cents." };
    const sum = ws.reduce((s, w) => s + w.weight, 0);
    if (sum !== total) return { error: `Exact amounts add up to ${sum / 100}, not ${total / 100}.` };
    return { shares: ws.map((w) => ({ memberId: w.memberId, cents: w.weight })) };
  }

  const eff = type === "equal" ? ws.map((w) => ({ ...w, weight: 1 })) : ws;
  const sumW = eff.reduce((s, w) => s + w.weight, 0);
  if (type === "percent" && Math.abs(sumW - 100) > 1e-9)
    return { error: `Percentages add up to ${+sumW.toFixed(4)}%, not 100%.` };

  const shares = eff.map((w) => ({ memberId: w.memberId, cents: Math.floor((total * w.weight) / sumW) }));
  let left = total - shares.reduce((s, x) => s + x.cents, 0);
  for (let i = 0; left > 0; i = (i + 1) % shares.length, left--) shares[i].cents++;
  return { shares };
}

/** Net balance per member: positive = is owed money, negative = owes money. */
export function netBalances(
  memberIds: number[],
  expenses: { paidBy: number; amountCents: number; shares: { memberId: number; cents: number }[] }[],
): Map<number, number> {
  const net = new Map(memberIds.map((id) => [id, 0]));
  for (const e of expenses) {
    net.set(e.paidBy, (net.get(e.paidBy) ?? 0) + e.amountCents);
    for (const s of e.shares) net.set(s.memberId, (net.get(s.memberId) ?? 0) - s.cents);
  }
  return net;
}

/**
 * Greedy debt simplification: repeatedly match the biggest debtor with the biggest creditor.
 * Yields at most n-1 payments (not always the theoretical minimum, which is NP-hard).
 */
export function simplifyDebts(net: Map<number, number>): { from: number; to: number; cents: number }[] {
  const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const out: { from: number; to: number; cents: number }[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.v - a.v);
    creditors.sort((a, b) => b.v - a.v);
    const d = debtors[0], c = creditors[0];
    const cents = Math.min(d.v, c.v);
    out.push({ from: d.id, to: c.id, cents });
    d.v -= cents;
    c.v -= cents;
    if (d.v === 0) debtors.shift();
    if (c.v === 0) creditors.shift();
  }
  return out;
}
