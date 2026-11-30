import type { Metadata } from "next";
import Link from "next/link";
import { Home, MessageSquare, Wrench, AlertTriangle } from "lucide-react";
import { C, PageHead, PHONE, PHONE_HREF, SMS_HREF, EMAIL } from "../_components/shared";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: { absolute: "Contact us | Prospera for Renters" },
  description: "Text, call or email Prospera Properties. You'll hear back in 5 minutes.",
};

export default function ContactPage() {
  return (
    <>
      <PageHead title="Talk to a real person." sub="Text, call or email. You'll hear back in 5 minutes." />

      <section className="px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-6xl mx-auto grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div>
            <div className="grid gap-4 sm:grid-cols-3 mb-10">
              <a href={SMS_HREF} className="rounded-xl border bg-white p-5" style={{ borderColor: C.border }}>
                <p className="text-sm font-semibold" style={{ color: C.muted }}>Text (fastest)</p>
                <p className="text-lg font-bold" style={{ color: C.navy }}>{PHONE}</p>
              </a>
              <a href={PHONE_HREF} className="rounded-xl border bg-white p-5" style={{ borderColor: C.border }}>
                <p className="text-sm font-semibold" style={{ color: C.muted }}>Call</p>
                <p className="text-lg font-bold" style={{ color: C.navy }}>{PHONE}</p>
              </a>
              <a href={`mailto:${EMAIL}`} className="rounded-xl border bg-white p-5 min-w-0" style={{ borderColor: C.border }}>
                <p className="text-sm font-semibold" style={{ color: C.muted }}>Email</p>
                <p className="text-lg font-bold truncate" style={{ color: C.navy }}>{EMAIL}</p>
              </a>
            </div>

            <h2 className="text-2xl font-bold mb-4" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>What do you need?</h2>
            <div className="space-y-3">
              <Link href="/homes" className="flex gap-4 items-start rounded-xl border bg-white p-5" style={{ borderColor: C.border }}>
                <Home size={24} style={{ color: C.navy }} className="shrink-0 mt-0.5" />
                <span><span className="block text-lg font-bold" style={{ color: C.navy }}>I&apos;m looking for a home</span>
                  <span className="block text-base" style={{ color: C.sec }}>See what&apos;s available and request a viewing in about a minute.</span></span>
              </Link>
              <a href={SMS_HREF} className="flex gap-4 items-start rounded-xl border bg-white p-5" style={{ borderColor: C.border }}>
                <MessageSquare size={24} style={{ color: C.navy }} className="shrink-0 mt-0.5" />
                <span><span className="block text-lg font-bold" style={{ color: C.navy }}>A question about a viewing or application</span>
                  <span className="block text-base" style={{ color: C.sec }}>Text us with the address and your name.</span></span>
              </a>
              <a href={SMS_HREF} className="flex gap-4 items-start rounded-xl border bg-white p-5" style={{ borderColor: C.border }}>
                <Wrench size={24} style={{ color: C.navy }} className="shrink-0 mt-0.5" />
                <span><span className="block text-lg font-bold" style={{ color: C.navy }}>I rent from Prospera and something needs fixing</span>
                  <span className="block text-base" style={{ color: C.sec }}>Text us what&apos;s wrong, where, and a photo if you can.</span></span>
              </a>
            </div>

            <div className="mt-6 rounded-xl p-5 flex gap-4 items-start" style={{ backgroundColor: "#FBEFF0", border: "1px solid #F0CDD2" }} role="note">
              <AlertTriangle size={24} style={{ color: "#AD2637" }} className="shrink-0 mt-0.5" />
              <p className="text-base" style={{ color: C.text }}>
                <b>Fire, a gas smell, or anyone in danger?</b> Get out and call <b>911</b> first. Then call us. This website and the form below aren&apos;t monitored for emergencies.
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-4" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Or send a message</h2>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
