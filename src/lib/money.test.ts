import { test } from "node:test";
import assert from "node:assert/strict";
import { computeShares, netBalances, simplifyDebts, toCents } from "./money.ts";

const ok = (r: ReturnType<typeof computeShares>) => {
  assert.ok("shares" in r, "error" in r ? r.error : "");
  return r.shares.map((s) => s.cents);
};

test("toCents", () => {
  assert.equal(toCents("12"), 1200);
  assert.equal(toCents("12.3"), 1230);
  assert.equal(toCents("0.07"), 7);
  assert.equal(toCents(" 5. "), 500);
  for (const bad of ["", "-1", "1.234", "abc", "1e3"]) assert.equal(toCents(bad), null, bad);
});

test("equal split distributes leftover cents", () => {
  const w = [1, 2, 3].map((memberId) => ({ memberId, weight: 1 }));
  assert.deepEqual(ok(computeShares(1000, "equal", w)), [334, 333, 333]);
  // unchecked members (weight 0) are excluded
  assert.deepEqual(ok(computeShares(1000, "equal", [...w.slice(0, 2), { memberId: 3, weight: 0 }])), [500, 500]);
});

test("exact, percent, shares", () => {
  assert.deepEqual(ok(computeShares(1000, "exact", [{ memberId: 1, weight: 300 }, { memberId: 2, weight: 700 }])), [300, 700]);
  assert.ok("error" in computeShares(1000, "exact", [{ memberId: 1, weight: 300 }]));
  assert.deepEqual(ok(computeShares(1001, "percent", [{ memberId: 1, weight: 50 }, { memberId: 2, weight: 50 }])), [501, 500]);
  assert.ok("error" in computeShares(1000, "percent", [{ memberId: 1, weight: 60 }, { memberId: 2, weight: 60 }]));
  assert.deepEqual(ok(computeShares(900, "shares", [{ memberId: 1, weight: 2 }, { memberId: 2, weight: 1 }])), [600, 300]);
  assert.ok("error" in computeShares(900, "shares", []));
});

test("balances + simplification settle everyone to zero", () => {
  // A paid 90 split 3 ways; B paid 30 for A and B.
  const net = netBalances([1, 2, 3], [
    { paidBy: 1, amountCents: 9000, shares: [1, 2, 3].map((memberId) => ({ memberId, cents: 3000 })) },
    { paidBy: 2, amountCents: 3000, shares: [1, 2].map((memberId) => ({ memberId, cents: 1500 })) },
  ]);
  assert.deepEqual([...net], [[1, 4500], [2, -1500], [3, -3000]]);
  const pays = simplifyDebts(net);
  assert.equal(pays.length, 2);
  for (const p of pays) {
    net.set(p.from, net.get(p.from)! + p.cents);
    net.set(p.to, net.get(p.to)! - p.cents);
  }
  assert.ok([...net.values()].every((v) => v === 0));
});
