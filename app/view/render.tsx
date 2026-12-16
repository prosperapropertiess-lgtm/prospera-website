import type { Metadata } from "next";
import { getSupabaseAdmin } from "@/lib/supabase";
import { PUBLIC_HOME_FIELDS, toPublicHome, homeSlug, type PublicHome } from "@/lib/viewing-requests";
import ViewFlow from "./ViewFlow";

const DESCRIPTION = "Pick a home and answer a few short questions to request a viewing.";

// Own link preview (title, text and image from opengraph-image.tsx), so a /view link
// texted to a renter doesn't show the site-wide property-management preview.
export const viewMetadata: Metadata = {
  title: { absolute: "Request a viewing | Prospera Properties" },
  description: DESCRIPTION,
  robots: { index: false },
  openGraph: { title: "Request a viewing", description: DESCRIPTION, type: "website", siteName: "Prospera Properties" },
  twitter: { card: "summary_large_image", title: "Request a viewing", description: DESCRIPTION },
};

/** Homes taking viewing requests right now, cheapest first. */
export async function availableHomes(): Promise<PublicHome[]> {
  const { data } = await getSupabaseAdmin()
    .from("properties")
    .select(PUBLIC_HOME_FIELDS)
    .eq("status", "published")
    .eq("is_managed", true)
    .eq("available", true)
    .order("price");
  return (data ?? []).map(toPublicHome);
}

export const findHome = (homes: PublicHome[], home: string | null | undefined) =>
  home ? homes.find((h) => h.id === home || homeSlug(h.address) === home.toLowerCase()) ?? null : null;

/** Shared by /view, /view?home=<id> and /view/<address-slug>. */
export async function renderView(home: string | null | undefined) {
  const homes = await availableHomes();
  return <ViewFlow homes={homes} preselect={findHome(homes, home)?.id ?? null} />;
}
