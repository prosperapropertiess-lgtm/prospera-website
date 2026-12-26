import { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getLandlordPosts, getRenterPosts } from "@/lib/blog";
import { neighbourhoods } from "@/lib/neighbourhoods";
import { getSupabaseAdmin } from "@/lib/supabase";
import { districts } from "@/lib/nx/data";

const BASE_URL = "https://www.prosperaproperties.co";

const RESIDENTS_URL = "https://residents.prosperaproperties.co";

// Rebuilt hourly so new or re-listed homes show up for search engines.
export const revalidate = 3600;

// One app serves two sites. Each host gets its own sitemap:
// residents.prosperaproperties.co → renter pages + renter posts
// www.prosperaproperties.co       → everything else + landlord posts
function residentsSitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/blog", "/homes", "/tools", "/tools/rental-cost", "/tools/move-in-budget", "/tools/compare-homes", "/guide/9-mistakes", "/about", "/contact", "/neighbourhoods", "/neighbourhoods/finder", "/neighbourhoods/about-the-data", ...districts().map((d) => `/neighbourhoods/${d.slug}`)];
  const pageRoutes: MetadataRoute.Sitemap = pages.map((path) => ({
    url: `${RESIDENTS_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" || path === "/blog" || path === "/homes" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/blog" ? 0.8 : 0.6,
  }));
  const postRoutes: MetadataRoute.Sitemap = getRenterPosts().map((post) => ({
    url: `${RESIDENTS_URL}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [...pageRoutes, ...postRoutes];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host") ?? "";
  if (host.startsWith("residents.")) return residentsSitemap();

  const posts = getLandlordPosts();

  // Fetch live property IDs from Supabase
  let propertyRoutes: MetadataRoute.Sitemap = [];
  try {
    const { data } = await getSupabaseAdmin()
      .from("properties")
      .select("id, slug, created_at")
      .eq("status", "published");

    propertyRoutes = (data || []).filter(p => p.slug).map((p) => ({
      url: `${BASE_URL}/listings/${p.slug}`,
      lastModified: new Date(p.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch {
    // Don't fail the build if Supabase is unreachable
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${BASE_URL}/landlords`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE_URL}/tenants`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE_URL}/listings`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
{ url: `${BASE_URL}/about`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/contact`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/blog`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE_URL}/faq`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE_URL}/property-management-london-ontario`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.95 },
    { url: `${BASE_URL}/resources`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${BASE_URL}/areas/london`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/areas/st-thomas`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/areas/strathroy`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE_URL}/services/student-rental-management`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.85 },
    { url: `${BASE_URL}/services/tenant-placement`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.85 },
    { url: `${BASE_URL}/services/airbnb-management`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.85 },
    { url: `${BASE_URL}/services/rent-collection`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.85 },
  ];

  const blogRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const neighbourhoodRoutes: MetadataRoute.Sitemap = neighbourhoods.map((n) => ({
    url: `${BASE_URL}/areas/${n.citySlug}/${n.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...propertyRoutes, ...blogRoutes, ...neighbourhoodRoutes];
}
