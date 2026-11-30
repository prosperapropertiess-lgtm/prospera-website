import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

// The renter-facing site, served at residents.prosperaproperties.co (see middleware).
export const metadata: Metadata = {
  metadataBase: new URL("https://residents.prosperaproperties.co"),
  title: { default: "Rent with Prospera Properties", template: "%s | Prospera for Renters" },
  description: "Homes for rent in London, St. Thomas and Strathroy, Ontario. See a home within 24 hours, hear back in 5 minutes, and apply fully online.",
  alternates: { canonical: "https://residents.prosperaproperties.co" },
};

const MAIN = "https://www.prosperaproperties.co";

export default function ResidentsLayout({ children }: { children: ReactNode }) {
  return (
    <div style={{ backgroundColor: "#F7F5F2", color: "#222222", fontFamily: "var(--font-dm-sans)" }}>
      <header className="sticky top-0 z-50" style={{ backgroundColor: "#1F2F3A" }}>
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Prospera for renters, home">
            <Image src="/logo.png" alt="Prospera Properties" width={36} height={36} className="h-9 w-auto" />
            <span className="text-base font-semibold" style={{ color: "#FAF8F5" }}>Prospera <span style={{ color: "rgba(250,248,245,0.6)", fontWeight: 400 }}>for renters</span></span>
          </Link>
          <a href="#homes" className="px-4 py-2.5 text-sm font-semibold rounded-lg transition-opacity hover:opacity-85"
            style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>
            See homes
          </a>
        </div>
      </header>

      {children}

      <footer className="px-5 sm:px-8 py-12" style={{ backgroundColor: "#1F2F3A", color: "rgba(250,248,245,0.75)" }}>
        <div className="max-w-5xl mx-auto grid gap-8 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-base font-semibold mb-2" style={{ color: "#FAF8F5" }}>Prospera Properties</p>
            <p>Homes for rent in London, St. Thomas and Strathroy, Ontario.</p>
          </div>
          <div>
            <p className="font-semibold mb-2" style={{ color: "#FAF8F5" }}>Talk to us</p>
            <p><a href="tel:5196971227" className="hover:underline">Call or text (519) 697-1227</a></p>
            <p><a href="mailto:hello@prosperaproperties.co" className="hover:underline">hello@prosperaproperties.co</a></p>
          </div>
          <div>
            <p className="font-semibold mb-2" style={{ color: "#FAF8F5" }}>Own a rental?</p>
            <p><a href={MAIN} className="hover:underline">Property management for owners →</a></p>
            <p className="mt-4"><a href={`${MAIN}/privacy`} className="hover:underline">Privacy policy</a></p>
          </div>
        </div>
        <p className="max-w-5xl mx-auto mt-10 text-xs" style={{ color: "rgba(250,248,245,0.45)" }}>© {new Date().getFullYear()} Prospera Properties</p>
      </footer>
    </div>
  );
}
