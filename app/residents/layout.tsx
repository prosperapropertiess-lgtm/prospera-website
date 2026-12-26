import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import ResidentsHeader from "./_components/ResidentsHeader";
import RentReportPopup from "@/components/ui/RentReportPopup";
import { MAIN_SITE, PHONE, PHONE_HREF, SMS_HREF, EMAIL } from "./_components/shared";

// The renter-facing site, served at residents.prosperaproperties.co (see middleware).
export const metadata: Metadata = {
  metadataBase: new URL("https://residents.prosperaproperties.co"),
  title: { absolute: "Prospera for Renters" },
  description: "Homes for rent in London, St. Thomas and Strathroy, Ontario, from a tenants-first property manager.",
};

const FOOT = [
  { title: "Renters", links: [{ href: "/homes", label: "Find a home" }, { href: "/neighbourhoods", label: "Explore neighbourhoods" }, { href: "/tools", label: "Free tools" }, { href: "/blog", label: "Renter blog" }] },
  { title: "Prospera", links: [{ href: "/about", label: "About us" }, { href: "/contact", label: "Contact" }, { href: MAIN_SITE, label: "For landlords" }] },
];

export default function ResidentsLayout({ children }: { children: ReactNode }) {
  return (
    <div style={{ backgroundColor: "#F7F5F2", color: "#222222", fontFamily: "var(--font-dm-sans)" }}>
      <ResidentsHeader />
      <div id="main">{children}</div>
      <RentReportPopup source="residents-rent-report-popup" />

      <footer className="px-5 sm:px-8 py-14 print:hidden" style={{ backgroundColor: "#1F2F3A", color: "rgba(250,248,245,0.75)" }}>
        <div className="max-w-6xl mx-auto grid gap-10 sm:grid-cols-2 lg:grid-cols-4 text-[15px]">
          <div>
            <p className="text-lg font-semibold mb-2" style={{ color: "#FAF8F5" }}>Prospera Properties</p>
            <p>A tenants-first property manager. Homes for rent in London, St. Thomas and Strathroy, Ontario.</p>
          </div>
          {FOOT.map((col) => (
            <div key={col.title}>
              <p className="font-semibold mb-3" style={{ color: "#FAF8F5" }}>{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.href}>{l.href.startsWith("http") ? <a href={l.href} className="hover:underline">{l.label}</a> : <Link href={l.href} className="hover:underline">{l.label}</Link>}</li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="font-semibold mb-3" style={{ color: "#FAF8F5" }}>Talk to us</p>
            <ul className="space-y-2">
              <li><a href={SMS_HREF} className="hover:underline">Text {PHONE}</a></li>
              <li><a href={PHONE_HREF} className="hover:underline">Call {PHONE}</a></li>
              <li><a href={`mailto:${EMAIL}`} className="hover:underline break-all">{EMAIL}</a></li>
            </ul>
          </div>
        </div>
        <div className="max-w-6xl mx-auto mt-12 pt-6 border-t flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ borderColor: "rgba(250,248,245,0.12)", color: "rgba(250,248,245,0.5)" }}>
          <span>© {new Date().getFullYear()} Prospera Properties</span>
          <a href={`${MAIN_SITE}/privacy`} className="hover:underline">Privacy</a>
        </div>
      </footer>
    </div>
  );
}
