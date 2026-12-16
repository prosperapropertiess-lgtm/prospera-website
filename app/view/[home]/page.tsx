import type { Metadata } from "next";
import { renderView, viewMetadata, availableHomes, findHome } from "../render";
import { prettyAddress } from "../og";

export const dynamic = "force-dynamic";

// A link to one home previews as that home: address and rent in the title.
export async function generateMetadata({ params }: { params: Promise<{ home: string }> }): Promise<Metadata> {
  const { home } = await params;
  const h = findHome(await availableHomes(), decodeURIComponent(home));
  if (!h) return viewMetadata;
  const address = prettyAddress(h.address);
  const title = `${address}: $${h.price.toLocaleString("en-CA")} a month`;
  const description = `Request a viewing of ${address}, ${h.city}. Answer a few short questions to book.`;
  return {
    ...viewMetadata,
    title: { absolute: `${title} | Prospera Properties` },
    description,
    openGraph: { ...viewMetadata.openGraph, title, description },
    twitter: { ...viewMetadata.twitter, title, description },
  };
}

export default async function ViewHomePage({ params }: { params: Promise<{ home: string }> }) {
  const { home } = await params;
  return renderView(decodeURIComponent(home));
}
