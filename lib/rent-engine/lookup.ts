import { serper, claude, json, MODEL } from "@/lib/rent-engine/sources";
import type { Lookup } from "@/lib/rent-engine/types";

// What the internet already says about this exact address: past rental ads, listing pages
// (beds, baths, size, year built). Shown to Ebin to check, never used as fact without a link.

export async function lookupAddress(address: string, city: string): Promise<Lookup> {
  const street = address.split(",")[0].trim();
  const hits = [
    ...(await serper(`"${street}" ${city} Ontario`)),
    ...(await serper(`"${street}" ${city} for rent`)),
  ];
  const seen = new Set<string>();
  const uniq = hits.filter((h) => h.link && !seen.has(h.link) && seen.add(h.link)).slice(0, 20);
  const empty: Lookup = { facts: [], pastAds: [], links: [] };
  const ai = claude();
  if (!uniq.length || !ai) return empty;

  const list = uniq.map((h, i) => `#${i} ${h.link}\n${h.title}\n${h.snippet}${h.date ? `\n(date: ${h.date})` : ""}`).join("\n\n");
  const msg = await ai.messages.create({
    model: MODEL, max_tokens: 2000,
    messages: [{ role: "user", content: `We're pricing the rental at: ${street}, ${city}, Ontario.
These are search results. Use ONLY results clearly about this exact address (same house number and street). Ignore other addresses, even on the same street.

${list}

Return ONLY JSON:
{"facts": [{"label": "Bedrooms|Bathrooms|Size|Year built|Property type|Lot|Parking|Last sold|Other", "value": "<as stated>", "i": <result number>}],
 "pastAds": [{"i": <result number>, "rent": <monthly $ or null>, "date": "YYYY-MM-DD or null"}],
 "relevant": [<result numbers about this exact address>]}
Never guess. If a result might be a different unit or address, leave it out.` }],
  }).catch((e) => { console.error("[rent-engine] lookup failed:", e?.message); return null; });
  const out = json<{ facts?: { label: string; value: string; i: number }[]; pastAds?: { i: number; rent: number | null; date: string | null }[]; relevant?: number[] }>(msg?.content.find((c) => c.type === "text")?.text ?? "");
  if (!out) return empty;
  const link = (i: number) => uniq[i]?.link ?? null;
  const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "web"; } };
  return {
    facts: (out.facts ?? []).filter((f) => f.value && link(f.i)).slice(0, 12).map((f) => ({ label: f.label, value: String(f.value).slice(0, 120), url: link(f.i) })),
    pastAds: (out.pastAds ?? []).filter((a) => link(a.i)).map((a) => ({ rent: a.rent && a.rent >= 300 && a.rent <= 20000 ? Math.round(a.rent) : null, date: a.date ?? null, url: link(a.i)!, site: site(link(a.i)!) })),
    links: (out.relevant ?? []).filter((i) => uniq[i]).slice(0, 8).map((i) => ({ title: uniq[i].title, url: uniq[i].link })),
  };
}
