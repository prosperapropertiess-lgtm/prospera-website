import type { Metadata } from "next";
import type { ReactNode } from "react";
import { poppins } from "@/app/fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: "Your property setup — Prospera Properties",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ManagementLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${poppins.variable} min-h-screen`}
      style={{
        background: "#F5F4F1",
        fontFamily: "var(--font-poppins), -apple-system, sans-serif",
        WebkitFontSmoothing: "antialiased",
        // @ts-expect-error CSS custom properties
        "--font-dm-sans": "var(--font-poppins)",
        "--font-cormorant": "var(--font-poppins)",
      }}
    >
      {children}
    </div>
  );
}
