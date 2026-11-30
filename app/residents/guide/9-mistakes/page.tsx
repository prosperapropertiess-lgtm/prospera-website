import type { Metadata } from "next";
import Link from "next/link";
import { C } from "../../_components/shared";
import NewsletterForm from "../../_components/NewsletterForm";

export const metadata: Metadata = {
  title: { absolute: "9 mistakes renters make when choosing a rental | Prospera Residents" },
  description: "A free guide for Ontario renters: the 9 most common mistakes people make when choosing a rental, and what to do instead.",
};

// The RentMatch lead magnet. Two mistakes are open to everyone; joining RentMatch opens all nine.
const MISTAKES: { title: string; cost: string; fix: string; link?: { href: string; label: string } }[] = [
  {
    title: "Comparing homes by base rent alone",
    cost: "A $1,700 home with nothing included can cost more each month than a $1,850 home with heat and water included. Base rent is only part of the bill.",
    fix: "Add up rent, hydro, heat, water, internet, parking and tenant insurance for every home you're considering. Then compare the totals.",
    link: { href: "/tools/compare-homes", label: "Compare homes side by side" },
  },
  {
    title: "Sending money before you've seen the home or signed anything",
    cost: "This is how most rental scams work: a great price, a landlord who's \"out of town\", and a request for a deposit to hold the place.",
    fix: "Don't pay anything until you've been inside the home and have a lease in front of you. In Ontario, a landlord can generally only ask for a rent deposit (no more than one month's rent) and a refundable key deposit. If you're unsure, check with the Landlord and Tenant Board or a local legal clinic.",
  },
  {
    title: "Not viewing the actual unit",
    cost: "Photos can be old, edited, or of a different unit in the same building. Problems like smells, noise and damp don't show up in pictures.",
    fix: "See the exact unit you'd be renting. Run the taps, open the windows, look under sinks, and check your phone signal.",
  },
  {
    title: "Skipping the commute test",
    cost: "A home that's 15 minutes away on a Sunday can be 40 minutes away at 8 a.m. You'll make that trip hundreds of times a year.",
    fix: "Do your real commute from the address at the time you'd actually travel. Visit the street in the evening too.",
  },
  {
    title: "Assuming what's included",
    cost: "Parking, laundry, storage, air conditioning, and who pays for which utility vary from home to home. Finding out after you sign is expensive.",
    fix: "Ask for a clear list of what's included and what isn't, and make sure it's written into the lease.",
  },
  {
    title: "Not asking how repairs work",
    cost: "The home is only as good as the response when something breaks. A slow landlord turns a small leak into weeks of stress.",
    fix: "Ask: How do I report a repair? How fast will someone get back to me? Who actually does the work? Vague answers tell you a lot.",
  },
  {
    title: "Not reading the lease",
    cost: "Rules about guests, parking, utilities and renewals are all in there, and you're agreeing to them when you sign.",
    fix: "Read every page before signing and ask about anything unclear. Most Ontario residential leases must use the province's Standard Lease form, so ask for it.",
  },
  {
    title: "Not recording the home's condition on move-in day",
    cost: "Without proof, it's your word against theirs about who caused that scratch or stain when you move out.",
    fix: "Walk through on day one and take dated photos and video of every room, including floors, walls, appliances and windows. Keep a copy.",
  },
  {
    title: "Skipping tenant insurance",
    cost: "Your landlord's insurance covers the building, not your belongings or your liability if something you do damages the unit.",
    fix: "Get a quote before move-in. It's often one of the cheapest lines in your monthly budget, and many leases require it.",
  },
];

const FREE = 2;

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ joined?: string }> }) {
  const joined = (await searchParams).joined === "1";
  const shown = joined ? MISTAKES : MISTAKES.slice(0, FREE);

  return (
    <>
      <section className="px-5 sm:px-8 pt-10 pb-10 sm:pt-16 sm:pb-14" style={{ backgroundColor: C.navy }}>
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "rgba(250,248,245,0.6)" }}>Free RentMatch guide</p>
          <h1 className="text-4xl sm:text-5xl font-bold leading-[1.08] mb-4" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>
            9 mistakes renters make when choosing a rental.
          </h1>
          <p className="text-lg" style={{ color: "rgba(250,248,245,0.8)" }}>And what to do instead. Five minutes to read, and it could save you a year in the wrong home.</p>
        </div>
      </section>

      {joined && (
        <section className="px-5 sm:px-8 pt-8">
          <div className="max-w-3xl mx-auto rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row gap-4 sm:items-center justify-between" style={{ backgroundColor: "#FFFFFF", border: `1px solid ${C.border}` }}>
            <div>
              <p className="text-lg font-bold" style={{ color: C.navy }}>You&apos;re in RentMatch. Here&apos;s your guide.</p>
              <p className="text-base" style={{ color: C.sec }}>Want homes matched to you too? Tell us what you need. It takes about 90 seconds.</p>
            </div>
            <Link href="/rent" className="shrink-0 text-center px-6 py-3.5 rounded-xl text-base font-semibold" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>Get matched</Link>
          </div>
        </section>
      )}

      <section className="px-5 sm:px-8 py-10 sm:py-14">
        <ol className="max-w-3xl mx-auto space-y-5">
          {shown.map((m, i) => (
            <li key={m.title} className="rounded-xl bg-white border p-6 sm:p-8" style={{ borderColor: C.border }}>
              <p className="text-sm font-semibold mb-1" style={{ color: C.muted }}>Mistake {i + 1} of 9</p>
              <h2 className="text-2xl font-bold mb-3 leading-snug" style={{ color: C.navy }}>{m.title}</h2>
              <p className="text-base mb-4" style={{ color: C.sec }}><b>Why it costs you:</b> {m.cost}</p>
              <div className="rounded-lg px-4 py-3" style={{ backgroundColor: C.bg, borderLeft: `3px solid ${C.navy}` }}>
                <p className="text-base" style={{ color: C.text }}><b>Do this instead:</b> {m.fix}</p>
              </div>
              {m.link && <Link href={m.link.href} className="inline-block mt-4 text-base font-semibold underline underline-offset-4" style={{ color: C.navy }}>{m.link.label} →</Link>}
            </li>
          ))}
        </ol>

        {!joined && (
          <div className="max-w-3xl mx-auto mt-6 rounded-2xl p-6 sm:p-10" style={{ backgroundColor: C.navy }}>
            <p className="text-sm font-semibold mb-2" style={{ color: "rgba(250,248,245,0.6)" }}>7 more to go</p>
            <p className="text-2xl sm:text-3xl font-bold mb-2" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Read all 9 free when you join RentMatch.</p>
            <p className="text-base mb-6" style={{ color: "rgba(250,248,245,0.8)" }}>The weekly for Ontario renters: homes matched to you, rule changes, partner perks, and tips that save you money.</p>
            <NewsletterForm source="residents-guide-gate" dark cta="Unlock the guide" />
          </div>
        )}

        {(
          <p className="max-w-3xl mx-auto mt-8 text-sm" style={{ color: C.muted }}>
            This guide is general information, not legal advice. For your situation, contact the Landlord and Tenant Board or a local legal clinic.
          </p>
        )}
      </section>
    </>
  );
}
