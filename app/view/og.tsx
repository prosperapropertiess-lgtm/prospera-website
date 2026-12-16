import { ImageResponse } from "next/og";
import type { PublicHome } from "@/lib/viewing-requests";

// Link-preview images for /view (iMessage, WhatsApp, Facebook, email).

export const OG_SIZE = { width: 1200, height: 630 };
const NAVY = "#1F2F3A", BG = "#F7F5F2", LIGHT = "#FAF8F5", MUTED = "#666666", BORDER = "#D8D2C8";

/** Outfit from Google Fonts, so the image matches the site. Falls back to the default font. */
async function outfit(weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Outfit:wght@${weight}`, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1)" } })).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch { return null; }
}

async function fonts() {
  const [bold, regular] = await Promise.all([outfit(700), outfit(400)]);
  return [bold && { name: "Outfit", data: bold, weight: 700 as const }, regular && { name: "Outfit", data: regular, weight: 400 as const }]
    .filter(Boolean) as { name: string; data: ArrayBuffer; weight: 400 | 700 }[];
}

/** Satori can't draw WebP/AVIF; only use photos it can render. */
const drawable = (url: string | null) => (url && /\.(jpe?g|png)(\?|$)/i.test(url) ? url : null);

/** "97 inkerman street" -> "97 Inkerman Street" for previews. */
export const prettyAddress = (a: string) => a.replace(/\b[a-z]/g, (c) => c.toUpperCase());

const money = (n: number) => `$${n.toLocaleString("en-CA")}`;
const facts = (h: PublicHome) =>
  [h.bedrooms != null && `${h.bedrooms} bed`, h.bathrooms != null && `${h.bathrooms} bath`, h.city].filter(Boolean).join(" · ");

/** Plain /view: a branded card saying what the link is for. */
export async function generalCard(homes: PublicHome[]) {
  const f = await fonts();
  const photo = homes.map((h) => drawable(h.image)).find(Boolean) ?? null;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: NAVY, fontFamily: f.length ? "Outfit" : "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: photo ? 640 : 1200, padding: "56px 60px" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 3, color: LIGHT }}>PROSPERA PROPERTIES</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 700, color: LIGHT, lineHeight: 1.05 }}>Request a viewing</div>
            <div style={{ display: "flex", fontSize: 30, color: "rgba(250,248,245,0.75)", marginTop: 20, lineHeight: 1.35 }}>
              Pick a home and answer a few short questions.
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "rgba(250,248,245,0.6)" }}>
            {homes.length ? `${homes.length} ${homes.length === 1 ? "home" : "homes"} available · London, Ontario` : "London, Ontario"}
          </div>
        </div>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={560} height={630} style={{ width: 560, height: 630, objectFit: "cover" }} />
        )}
      </div>
    ),
    { ...OG_SIZE, fonts: f },
  );
}

/** /view/<home>: that home's photo, address and rent. */
export async function homeCard(h: PublicHome) {
  const f = await fonts();
  const photo = drawable(h.image);
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: BG, fontFamily: f.length ? "Outfit" : "sans-serif" }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={1200} height={430} style={{ width: 1200, height: 430, objectFit: "cover" }} />
        ) : (
          <div style={{ display: "flex", alignItems: "center", padding: "0 56px", width: 1200, height: 430, background: NAVY, color: LIGHT, fontSize: 64, fontWeight: 700 }}>
            Request a viewing
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: 1, padding: "0 56px", borderTop: `1px solid ${BORDER}` }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 820 }}>
            <div style={{ display: "flex", fontSize: 46, fontWeight: 700, color: NAVY }}>{prettyAddress(h.address)}</div>
            <div style={{ display: "flex", fontSize: 26, color: MUTED, marginTop: 8 }}>{facts(h)}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: NAVY }}>{money(h.price)}</div>
            <div style={{ display: "flex", fontSize: 24, color: MUTED }}>a month</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: f },
  );
}
