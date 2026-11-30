import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { expenses, expenseShares, members, trips } from "@/db/schema";

export async function getTrip(id: string) {
  const [trip] = await db.select().from(trips).where(eq(trips.id, id));
  if (!trip) return null;
  const [people, rows] = await Promise.all([
    db.select().from(members).where(eq(members.tripId, id)).orderBy(asc(members.id)),
    db.select().from(expenses).where(eq(expenses.tripId, id)).orderBy(desc(expenses.date), desc(expenses.id)),
  ]);
  const shares = rows.length
    ? await db.select().from(expenseShares).where(inArray(expenseShares.expenseId, rows.map((e) => e.id)))
    : [];
  return {
    trip,
    members: people,
    expenses: rows.map((e) => ({ ...e, shares: shares.filter((s) => s.expenseId === e.id) })),
  };
}

export type TripData = NonNullable<Awaited<ReturnType<typeof getTrip>>>;
