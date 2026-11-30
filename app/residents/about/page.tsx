import type { Metadata } from "next";
import Link from "next/link";
import { C, PageHead, PHONE, SMS_HREF } from "../_components/shared";
import { PROMISES } from "../_components/promises";

export const metadata: Metadata = {
  title: { absolute: "About us: a tenants-first property manager | Prospera for Renters" },
  description: "Prospera Properties manages homes in London, St. Thomas and Strathroy, Ontario, and treats the people who live in them as the point.",
};

export default function AboutPage() {
  return (
    <>
      <PageHead title="We're a tenants-first property manager." sub="We look after homes for their owners. We look after the people who live in them just as seriously." />

      <section className="px-5 sm:px-8 py-14 sm:py-20">
        <div className="max-w-3xl mx-auto text-lg leading-relaxed space-y-5" style={{ color: C.sec }}>
          <p>
            You&apos;ve probably dealt with a landlord who took days to call back, or a fee nobody mentioned until move-in day. We started Prospera Properties to run rentals the other way.
          </p>
          <p>
            We&apos;re a local company in Southwestern Ontario, managing homes in London, St. Thomas and Strathroy. Ebin Jaison started it.
          </p>
          <p>
            Here&apos;s the thinking. When renters get straight answers and fair treatment, they look after the home and they stay. That&apos;s good for them and good for the owner. So being on the renter&apos;s side isn&apos;t charity for us. It&apos;s how the whole thing works.
          </p>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-14 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-10" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>What tenants-first means here</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[...PROMISES,
              { title: "A person makes every decision", body: "Software helps us move fast. It never decides who gets a home. A real person reads your application." },
              { title: "The costs, up front", body: "Every listing shows the base rent and what's included before you book a viewing." },
            ].map((p) => (
              <div key={p.title} className="rounded-xl border p-6" style={{ borderColor: C.border, backgroundColor: C.bg }}>
                <p className="text-lg font-bold mb-1" style={{ color: C.navy }}>{p.title}</p>
                <p className="text-base" style={{ color: C.sec }}>{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-16 text-center" style={{ backgroundColor: C.navy }}>
        <h2 className="text-3xl font-bold mb-3" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>See how it feels.</h2>
        <p className="text-lg mb-8" style={{ color: "rgba(250,248,245,0.75)" }}>Browse what&apos;s available, or text us a question.</p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link href="/homes" className="px-8 py-4 rounded-xl text-base font-semibold" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>See available homes</Link>
          <a href={SMS_HREF} className="text-base font-medium border-b pb-px" style={{ color: "rgba(250,248,245,0.75)", borderColor: "rgba(250,248,245,0.3)" }}>or text {PHONE} →</a>
        </div>
      </section>
    </>
  );
}
