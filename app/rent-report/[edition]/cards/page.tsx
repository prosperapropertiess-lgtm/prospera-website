import type { Metadata } from "next";
import { loadFindings } from "@/lib/market/findings";

// Cached for an hour: the report only changes when the weekly market sync runs.
export const revalidate = 3600;
export const metadata: Metadata = { title: { absolute: "Newsletter cards | London Rent Report" }, robots: { index: false } };

// This week's findings as ready-made images for the email newsletter:
// save the image, paste the line under it.
export default async function Cards({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  const data = await loadFindings(edition);
  const NAVY = "#1F2F3A", MUTED = "#666666", BORDER = "#D8D2C8";

  return (
    <main style={{ background: "#F7F5F2", minHeight: "100vh", padding: "48px 20px", fontFamily: "var(--font-dm-sans, sans-serif)" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: MUTED, margin: 0 }}>Newsletter cards</p>
        <h1 style={{ fontSize: 34, fontWeight: 700, color: NAVY, margin: "8px 0 6px", fontFamily: "var(--font-cormorant, sans-serif)" }}>{data ? data.label : "No scan yet"}</h1>
        <p style={{ fontSize: 16, color: "#333", margin: "0 0 32px" }}>
          Pick one for this week&apos;s email. Right-click the image to save it, then paste the line under it. Biggest finding first.
        </p>
        {data?.findings.map((f) => {
          const src = `/rent-report/${edition}/finding-image?k=${f.key}`;
          return (
            <section key={f.key} style={{ background: "#FFFFFF", border: `1px solid ${BORDER}`, borderRadius: 12, padding: 20, marginBottom: 24 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={f.headline} width={1200} height={800} style={{ width: "100%", height: "auto", borderRadius: 8, display: "block" }} />
              <p style={{ fontSize: 16, color: "#222", margin: "16px 0 8px", lineHeight: 1.5 }}>{f.caption}</p>
              <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>
                {f.a.n + f.b.n} ads compared · <a href={src} download={`rent-${f.key}.png`} style={{ color: NAVY, fontWeight: 600 }}>Download image</a>
              </p>
            </section>
          );
        })}
        {data && !data.findings.length && <p style={{ color: MUTED }}>Not enough ads this week to compare fairly.</p>}
      </div>
    </main>
  );
}
