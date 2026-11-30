import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, Scale, Wallet } from "lucide-react";
import { C, PageHead } from "../_components/shared";

export const metadata: Metadata = {
  title: { absolute: "Free renter tools | Prospera for Renters" },
  description: "Free calculators for renters in Ontario: the real monthly cost of a home, comparing rentals, and the cash you need to move.",
};

const TOOLS = [
  { href: "/tools/rental-cost", icon: Calculator, title: "What will this home really cost?", body: "Rent plus hydro, heat, water, internet and the rest. Your real monthly number.", cta: "Calculate my costs" },
  { href: "/tools/compare-homes", icon: Scale, title: "Which home actually costs less?", body: "Put up to three homes side by side. Lower rent isn't always cheaper.", cta: "Compare homes" },
  { href: "/tools/move-in-budget", icon: Wallet, title: "How much cash do you need to move?", body: "First month, deposits, movers and setup. Know the number before move-in day.", cta: "Plan my move-in" },
];

export default function ToolsPage() {
  return (
    <>
      <PageHead title="Free tools for renters" sub="No sign-up, no email needed. Your numbers stay on your device." />
      <section className="px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-6xl mx-auto grid gap-5 md:grid-cols-3">
          {TOOLS.map(({ href, icon: Icon, title, body, cta }) => (
            <Link key={href} href={href} className="group rounded-2xl border bg-white p-7 flex flex-col" style={{ borderColor: C.border, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
              <Icon size={28} strokeWidth={1.75} style={{ color: C.navy }} className="mb-4" />
              <h2 className="text-xl font-bold mb-2" style={{ color: C.navy }}>{title}</h2>
              <p className="text-base mb-6" style={{ color: C.sec }}>{body}</p>
              <span className="mt-auto text-base font-semibold group-hover:underline underline-offset-4" style={{ color: C.burgundy }}>{cta} →</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
