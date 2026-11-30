"use server";

import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { expenses, expenseShares, members, trips } from "@/db/schema";
import { CATEGORIES, CURRENCIES, SETTLEMENT } from "@/lib/constants";
import { computeShares, toCents, toWeights, type SplitType } from "@/lib/money";

// Server actions are public POST endpoints: every argument is untrusted, and the trip id is the only credential.

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function memberIds(tripId: string) {
  const rows = await db.select({ id: members.id }).from(members).where(eq(members.tripId, String(tripId)));
  return new Set(rows.map((r) => r.id));
}

export async function createTrip(formData: FormData) {
  const name = str(formData.get("name"), 100);
  const currency = str(formData.get("currency"), 3);
  const people = [...new Set(str(formData.get("people"), 5000).split(/[\n,]/).map((p) => p.trim().slice(0, 50)).filter(Boolean))];
  if (!name || !CURRENCIES.includes(currency) || people.length === 0 || people.length > 50) {
    throw new Error("Invalid trip details"); // the form's `required` attributes prevent this in normal use
  }
  const id = randomBytes(16).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.insert(trips).values({ id, name, currency });
    await tx.insert(members).values(people.map((p) => ({ tripId: id, name: p })));
  });
  redirect(`/t/${id}`);
}

export async function addMember(tripId: string, formData: FormData) {
  const name = str(formData.get("name"), 50);
  const [trip] = await db.select({ id: trips.id }).from(trips).where(eq(trips.id, String(tripId)));
  if (!name || !trip) return;
  await db.insert(members).values({ tripId: trip.id, name });
  refresh();
}

export type ExpenseInput = {
  description: string;
  amount: string;
  category: string;
  date: string;
  paidBy: number;
  splitType: SplitType;
  values: { memberId: number; value: string }[];
};

export async function saveExpense(tripId: string, expenseId: number | null, input: ExpenseInput): Promise<{ error: string }> {
  const ids = await memberIds(tripId);
  const description = str(input?.description, 200);
  const amountCents = toCents(str(input?.amount, 20));
  const date = str(input?.date, 10);
  const splitType = input?.splitType;

  if (!ids.size) return { error: "Trip not found." };
  if (!description) return { error: "Add a description." };
  if (!amountCents) return { error: "Enter an amount greater than 0 (up to 2 decimals)." };
  if (!(CATEGORIES as readonly string[]).includes(input.category)) return { error: "Pick a category." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) return { error: "Pick a valid date." };
  if (!ids.has(input.paidBy)) return { error: "Pick who paid." };
  if (!["equal", "exact", "percent", "shares"].includes(splitType)) return { error: "Pick a split type." };
  if (
    !Array.isArray(input.values) ||
    input.values.some((v) => !ids.has(v?.memberId) || typeof v.value !== "string") ||
    new Set(input.values.map((v) => v.memberId)).size !== input.values.length
  )
    return { error: "Invalid people in split." };

  const weights = toWeights(splitType, input.values);
  const result = computeShares(amountCents, splitType, weights);
  if ("error" in result) return result;

  const row = { tripId, description, category: input.category, amountCents, paidBy: input.paidBy, splitType, date };
  const saved = await db.transaction(async (tx) => {
    const [e] = expenseId
      ? await tx.update(expenses).set(row).where(and(eq(expenses.id, Number(expenseId)), eq(expenses.tripId, tripId))).returning()
      : await tx.insert(expenses).values(row).returning();
    if (!e) return false;
    await tx.delete(expenseShares).where(eq(expenseShares.expenseId, e.id));
    await tx.insert(expenseShares).values(
      result.shares.map((s) => ({ expenseId: e.id, memberId: s.memberId, cents: s.cents, weight: weights.find((w) => w.memberId === s.memberId)!.weight })),
    );
    return true;
  });
  if (!saved) return { error: "Expense not found." };
  redirect(`/t/${tripId}`);
}

export async function deleteExpense(tripId: string, expenseId: number) {
  await db.delete(expenses).where(and(eq(expenses.id, Number(expenseId)), eq(expenses.tripId, String(tripId))));
  refresh();
}

export async function recordSettlement(tripId: string, from: number, to: number, cents: number) {
  const ids = await memberIds(tripId);
  if (!ids.has(from) || !ids.has(to) || from === to || !Number.isSafeInteger(cents) || cents <= 0) return;
  await db.transaction(async (tx) => {
    const [e] = await tx
      .insert(expenses)
      .values({ tripId, description: "Settle up", category: SETTLEMENT, amountCents: cents, paidBy: from, splitType: "exact", date: new Date().toISOString().slice(0, 10) })
      .returning();
    await tx.insert(expenseShares).values({ expenseId: e.id, memberId: to, cents, weight: cents });
  });
  refresh();
}
