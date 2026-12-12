import { MetadataRoute } from "next";
import { headers } from "next/headers";

const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Each site points crawlers at its own sitemap (see app/sitemap.ts).
  const host = (await headers()).get("host") ?? "";
  const sitemap = host.startsWith("residents.")
    ? "https://residents.prosperaproperties.co/sitemap.xml"
    : "https://www.prosperaproperties.co/sitemap.xml";
  return {
    rules: [
      // AI crawlers: only block true admin/API paths — let them read all public content
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: ["/api/", "/admin/"],
      })),
      // All other bots: keep portal and form sections private
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/owners/", "/tenants/", "/onboard/", "/agents/", "/apply/", "/market-comp/", "/vendor/"],
      },
    ],
    sitemap,
  };
}
