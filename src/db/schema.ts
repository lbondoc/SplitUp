import { date, doublePrecision, index, integer, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

// The trip id is an unguessable random string: knowing it is the only access control.
export const trips = pgTable("trips", {
  id: text().primaryKey(),
  name: text().notNull(),
  currency: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const members = pgTable(
  "members",
  {
    id: serial().primaryKey(),
    tripId: text().notNull().references(() => trips.id, { onDelete: "cascade" }),
    name: text().notNull(),
  },
  (t) => [index().on(t.tripId)],
);

// Settlements ("A paid B back") are stored as expenses with category "settlement",
// paid by A with B's share = the amount, so balance math needs no special case.
export const expenses = pgTable(
  "expenses",
  {
    id: serial().primaryKey(),
    tripId: text().notNull().references(() => trips.id, { onDelete: "cascade" }),
    description: text().notNull(),
    category: text().notNull(),
    amountCents: integer().notNull(),
    paidBy: integer().notNull().references(() => members.id),
    splitType: text().notNull(),
    date: date().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.tripId)],
);

export const expenseShares = pgTable(
  "expense_shares",
  {
    expenseId: integer().notNull().references(() => expenses.id, { onDelete: "cascade" }),
    memberId: integer().notNull().references(() => members.id),
    // What the user typed (cents / percent / share count), kept so the edit form can be refilled.
    weight: doublePrecision().notNull(),
    cents: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.expenseId, t.memberId] })],
);
