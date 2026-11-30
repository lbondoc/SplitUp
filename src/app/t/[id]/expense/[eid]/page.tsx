import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SETTLEMENT } from "@/lib/constants";
import { getTrip } from "@/lib/trip";
import { ExpenseForm } from "./expense-form";

export default function Page({ params }: PageProps<"/t/[id]/expense/[eid]">) {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: Promise<{ id: string; eid: string }> }) {
  const { id, eid } = await params;
  const data = await getTrip(id);
  if (!data) notFound();
  const expense = eid === "new" ? null : data.expenses.find((e) => String(e.id) === eid && e.category !== SETTLEMENT);
  if (expense === undefined) notFound();

  return (
    <div className="space-y-4">
      <Link href={`/t/${id}`} className="text-sm text-emerald-700 hover:underline">
        ← Back to {data.trip.name}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{expense ? "Edit expense" : "Add expense"}</h1>
      <ExpenseForm tripId={id} currency={data.trip.currency} members={data.members} expense={expense} />
    </div>
  );
}
