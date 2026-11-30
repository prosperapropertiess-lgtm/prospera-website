import { getRenterPosts } from "@/lib/blog";

// RSS for the renter blog: residents.prosperaproperties.co/blog/feed
export const revalidate = 3600;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SITE = "https://residents.prosperaproperties.co";

export function GET() {
  const items = getRenterPosts().slice(0, 50).map((p) => `
    <item>
      <title>${esc(p.title)}</title>
      <link>${SITE}/blog/${p.slug}</link>
      <guid>${SITE}/blog/${p.slug}</guid>
      <pubDate>${new Date(`${String(p.date).slice(0, 10)}T12:00:00Z`).toUTCString()}</pubDate>
      <category>${esc(p.category ?? "")}</category>
      <description>${esc(p.excerpt ?? "")}</description>
    </item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>Prospera renter blog</title>
  <link>${SITE}/blog</link>
  <description>Straight answers for renters in London, St. Thomas and Strathroy, Ontario.</description>
  <language>en-ca</language>${items}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
