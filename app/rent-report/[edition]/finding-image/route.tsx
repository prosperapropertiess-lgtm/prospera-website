import { ImageResponse } from "next/og";
import { loadFindings } from "@/lib/market/findings";
import { cad } from "@/lib/market/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const W = 1200, H = 800;
const NAVY = "#1F2F3A", BG = "#F7F5F2", BURG = "#8B2030", MUTED = "#666666", PALE = "#C9D1D7", BORDER = "#D8D2C8";

async function outfit(weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Outfit:wght@${weight}`, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1)" } })).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch { return null; }
}

/** One finding as a newsletter image: a headline and two bars. ?k=laundry|pets|garage|basement|area|rooms */
export async function GET(req: Request, { params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  const k = new URL(req.url).searchParams.get("k");
  const [data, bold, regular] = await Promise.all([loadFindings(edition), outfit(700), outfit(400)]);
  const fonts = [bold && { name: "Outfit", data: bold, weight: 700 as const }, regular && { name: "Outfit", data: regular, weight: 400 as const }]
    .filter(Boolean) as { name: string; data: ArrayBuffer; weight: 400 | 700 }[];
  const f = data?.findings.find((x) => x.key === k) ?? data?.findings[0];
  if (!data || !f) return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", background: BG }} />, { width: W, height: H });

  const maxW = W - 120 - 260;
  const bar = (v: number) => Math.max(40, Math.round((v / f.a.value) * maxW));
  const day = (d: string, year = false) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  const date = data.fromDate && data.toDate && data.fromDate !== data.toDate ? `found ${day(data.fromDate)} to ${day(data.toDate, true)}` : `found ${day(data.toDate ?? data.scanDate, true)}`;

  const Row = ({ s, top }: { s: { label: string; value: number; n: number }; top: boolean }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: NAVY }}>
        <span style={{ display: "flex", fontWeight: 700 }}>{s.label}</span>
        <span style={{ display: "flex", color: MUTED }}>{s.n} ads</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", width: bar(s.value), height: 64, borderRadius: 10, background: top ? NAVY : PALE }} />
        <span style={{ display: "flex", fontSize: 48, fontWeight: 700, color: NAVY }}>{cad(s.value)}</span>
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: BG, fontFamily: fonts.length ? "Outfit" : "sans-serif", padding: "48px 60px 40px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: MUTED, letterSpacing: 3, fontWeight: 700 }}>
          <span>LONDON RENT REPORT</span><span>{data.label.toUpperCase()}</span>
        </div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 72, fontWeight: 700, color: NAVY, lineHeight: 1.05 }}>{f.headline}</div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 28, color: "#333" }}>{`Typical asking rent, ${f.scope.toLowerCase()} in London`}</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 34, marginTop: 52 }}>
          <Row s={f.a} top />
          <Row s={f.b} top={false} />
        </div>

        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", borderTop: `2px solid ${BORDER}`, paddingTop: 22, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ display: "flex", fontSize: 24, color: NAVY, fontWeight: 700 }}>{`From ${data.totalAds.toLocaleString()} London rental ads ${date}`}</span>
            <span style={{ display: "flex", fontSize: 20, color: MUTED }}>Asking rents in public ads. Compares ads, not causes.</span>
          </div>
          <span style={{ display: "flex", background: BURG, color: "#FAF8F5", fontSize: 22, fontWeight: 700, padding: "14px 24px", borderRadius: 10, letterSpacing: 1 }}>PROSPERA PROPERTIES</span>
        </div>
      </div>
    ),
    { width: W, height: H, fonts, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
