import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addMember, deleteExpense, recordSettlement } from "@/app/actions";
import { SETTLEMENT } from "@/lib/constants";
import { formatCents, netBalances, simplifyDebts } from "@/lib/money";
import { getTrip } from "@/lib/trip";
import { ConfirmButton, CopyLink } from "./client-bits";

export default function Page({ params }: PageProps<"/t/[id]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading trip…</p>}>
      <Trip params={params} />
    </Suspense>
  );
}

async function Trip({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTrip(id);
  if (!data) notFound();
  const { trip, members, expenses } = data;

  const money = (c: number) => formatCents(c, trip.currency);
  const name = new Map(members.map((m) => [m.id, m.name]));
  const net = netBalances(members.map((m) => m.id), expenses);
  const payments = simplifyDebts(net);
  const spent = expenses.filter((e) => e.category !== SETTLEMENT).reduce((s, e) => s + e.amountCents, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{trip.name}</h1>
          <p className="text-sm text-slate-500">
            {money(spent)} total spent · {members.length} people
          </p>
        </div>
        <CopyLink />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Balances</h2>
          <ul className="space-y-2">
            {members.map((m) => {
              const v = net.get(m.id) ?? 0;
              return (
                <li key={m.id} className="flex justify-between gap-2">
                  <span>{m.name}</span>
                  <span className={v > 0 ? "text-emerald-700" : v < 0 ? "text-rose-700" : "text-slate-500"}>
                    {v > 0 ? `gets back ${money(v)}` : v < 0 ? `owes ${money(-v)}` : "settled"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card">
          <h2 className="mb-3 font-semibold">Settle up</h2>
          {payments.length === 0 ? (
            <p className="text-slate-500">Everyone is settled up.</p>
          ) : (
            <ul className="space-y-2">
              {payments.map((p) => (
                <li key={`${p.from}-${p.to}`} className="flex items-center justify-between gap-2">
                  <span>
                    <b>{name.get(p.from)}</b> pays <b>{name.get(p.to)}</b> {money(p.cents)}
                  </span>
                  <form action={recordSettlement.bind(null, trip.id, p.from, p.to, p.cents)}>
                    <ConfirmButton message={`Record that ${name.get(p.from)} paid ${name.get(p.to)} ${money(p.cents)}?`} className="btn-ghost text-emerald-700">
                      Mark paid
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Expenses</h2>
          <Link href={`/t/${trip.id}/expense/new`} className="btn">
            Add expense
          </Link>
        </div>
        {expenses.length === 0 ? (
          <p className="text-slate-500">No expenses yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {expenses.map((e) => {
              const settlement = e.category === SETTLEMENT;
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {settlement ? `${name.get(e.paidBy)} paid ${name.get(e.shares[0]?.memberId)}` : e.description}
                    </p>
                    <p className="text-sm text-slate-500">
                      {e.date} · <span className="capitalize">{e.category}</span>
                      {!settlement && ` · paid by ${name.get(e.paidBy)} · split ${e.shares.length} ways`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="mr-2 font-semibold tabular-nums">{money(e.amountCents)}</span>
                    {!settlement && (
                      <Link href={`/t/${trip.id}/expense/${e.id}`} className="btn-ghost">
                        Edit
                      </Link>
                    )}
                    <form action={deleteExpense.bind(null, trip.id, e.id)}>
                      <ConfirmButton message="Delete this entry?" className="btn-ghost text-rose-700">
                        Delete
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">People</h2>
        <p className="mb-3 text-slate-700">{members.map((m) => m.name).join(", ")}</p>
        <form action={addMember.bind(null, trip.id)} className="flex gap-2">
          <label htmlFor="new-member" className="sr-only">Name</label>
          <input id="new-member" name="name" required maxLength={50} placeholder="Add a person" className="input" />
          <button className="btn shrink-0">Add</button>
        </form>
      </section>
    </div>
  );
}
