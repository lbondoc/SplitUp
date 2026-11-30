import { createTrip } from "./actions";
import { CURRENCIES } from "@/lib/constants";

export default function Home() {
  return (
    <div className="space-y-6">
      <section className="pt-4">
        <h1 className="text-3xl font-bold tracking-tight">Split trip costs without the spreadsheet.</h1>
        <p className="mt-2 text-slate-600">
          Create a trip, share the link with your group, and log who paid for what. SplitUp works out who owes whom
          in the fewest payments.
        </p>
      </section>

      <form action={createTrip} className="card space-y-4">
        <h2 className="text-lg font-semibold">New trip</h2>
        <div>
          <label htmlFor="name" className="label">Trip name</label>
          <input id="name" name="name" required maxLength={100} placeholder="Lisbon 2027" className="input" />
        </div>
        <div>
          <label htmlFor="currency" className="label">Currency</label>
          <select id="currency" name="currency" className="input" defaultValue="USD">
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="people" className="label">Who&apos;s going? (one name per line)</label>
          <textarea id="people" name="people" required rows={4} placeholder={"Alex\nSam\nJordan"} className="input" />
        </div>
        <button className="btn w-full sm:w-auto">Create trip</button>
        <p className="text-xs text-slate-500">Anyone with the trip link can view and edit it, so share it only with your group.</p>
      </form>
    </div>
  );
}
