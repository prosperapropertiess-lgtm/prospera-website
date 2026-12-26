"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Heart } from "lucide-react";
import { useSaved } from "./SaveButton";
import { MAIN_SITE } from "./shared";

const NAV = [
  { href: "/homes", label: "Find a home" },
  { href: "/neighbourhoods", label: "Neighbourhoods" },
  { href: "/tools", label: "Tools" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function ResidentsHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const saved = useSaved().length;
  // pathname is the visitor's URL ("/homes"), or "/residents/homes" on a preview without the subdomain.
  const here = (href: string) => pathname === href || pathname.startsWith(`${href}/`) || pathname.endsWith(href);

  return (
    <header className="sticky top-0 z-50" style={{ backgroundColor: "#1F2F3A" }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-white focus:text-black">Skip to content</a>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label="Prospera Residents, home">
          <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-auto brightness-0 invert" />
          <span className="text-base font-semibold" style={{ color: "#FAF8F5" }}>
            Prospera <span style={{ color: "rgba(250,248,245,0.6)", fontWeight: 400 }}>Residents</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[15px] font-medium transition-colors hover:text-white"
              style={{ color: here(n.href) ? "#FFFFFF" : "rgba(250,248,245,0.75)" }} aria-current={here(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
          <a href={MAIN_SITE} className="text-sm transition-colors hover:text-white" style={{ color: "rgba(250,248,245,0.55)" }}>For landlords</a>
          <SavedLink n={saved} />
        </nav>

        <div className="md:hidden flex items-center gap-1">
        <SavedLink n={saved} />
        <button type="button" className="md:hidden w-11 h-11 flex items-center justify-center rounded-lg" aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open} onClick={() => setOpen((o) => !o)} style={{ color: "#FAF8F5" }}>
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
        </div>
      </div>

      {open && (
        <nav className="md:hidden border-t px-5 pb-5" style={{ borderColor: "rgba(250,248,245,0.12)" }} aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-3.5 text-lg font-medium border-b" style={{ color: "#FAF8F5", borderColor: "rgba(250,248,245,0.08)" }}>
              {n.label}
            </Link>
          ))}
          <a href={MAIN_SITE} className="block pt-4 text-base" style={{ color: "rgba(250,248,245,0.6)" }}>For landlords →</a>
        </nav>
      )}
    </header>
  );
}

function SavedLink({ n }: { n: number }) {
  return (
    <Link href="/saved" aria-label={`Saved homes (${n})`} className="relative w-11 h-11 flex items-center justify-center rounded-lg" style={{ color: "#FAF8F5" }}>
      <Heart size={22} fill={n ? "#FAF8F5" : "none"} />
      {n > 0 && (
        <span className="absolute top-1 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center" style={{ backgroundColor: "#8B2030", color: "#FAF8F5" }}>{n}</span>
      )}
    </Link>
  );
}
