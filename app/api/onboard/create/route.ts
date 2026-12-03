import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { linkRequestToSession } from "@/lib/comp-requests";
import { onboardEmail1Welcome, placementWelcomeEmail } from "@/lib/emails";

function generateToken(): string {
  const rand = randomBytes(8).toString("hex");
  return `ob-${rand}`;
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { owner_name, owner_email, owner_phone, property_address, property_lat, property_lng, property_type, service_type, has_tenant, property_city, bedrooms, bathrooms, parking_spots, parking_type, property_condition, owner_action_items, rent_low, rent_market, rent_premium, comparables, market_research, comp_request_id, call_notes } = body;

  if (!owner_name || !owner_email || !property_address) {
    return NextResponse.json({ error: "owner_name, owner_email, and property_address are required" }, { status: 400 });
  }

  const token = generateToken();
  const sb = getSupabaseAdmin();
  const BASE = process.env.NEXT_PUBLIC_BASE_URL ?? "https://www.prosperaproperties.co";

  const { error } = await sb.from("onboarding_sessions").insert({
    token,
    current_step: 3,
    status: "in_progress",
    service_type: service_type === "management" ? "management" : "placement",
    has_tenant: service_type === "management" ? (has_tenant !== false) : false,
    owner_name,
    owner_email,
    owner_phone: owner_phone || null,
    property_address,
    property_lat: property_lat ?? null,
    property_lng: property_lng ?? null,
    property_city: property_city || null,
    property_type: property_type || null,
    approx_monthly_rent: rent_market || null,
    bedrooms: bedrooms ? Number(bedrooms) : null,
    bathrooms: bathrooms ? Number(bathrooms) : null,
    parking_spots: parking_spots ? Number(parking_spots) : null,
    parking_type: parking_type || null,
    property_condition: property_condition || null,
    owner_action_items: owner_action_items || null,
    rent_low: rent_low ? Number(rent_low) : null,
    rent_market: rent_market ? Number(rent_market) : null,
    rent_premium: rent_premium ? Number(rent_premium) : null,
    step2_completed_at: new Date().toISOString(),
    ...(comparables?.length ? { comparables } : {}),
    ...(market_research ? { market_research } : {}),
    ...(typeof call_notes === "string" && call_notes.trim() ? { call_notes: call_notes.trim() } : {}),
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Muse may still be searching Marketplace: when it finishes, its comps go onto this analysis.
  if (typeof comp_request_id === "string" && comp_request_id) await linkRequestToSession(comp_request_id, token).catch(() => null);

  // Send welcome email immediately
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const isPlacement = (service_type === "placement");
    const dashboardUrl = `${BASE}/onboard/${token}`;

    let html: string;
    let subject: string;

    if (isPlacement) {
      html = placementWelcomeEmail({
        ownerName: owner_name,
        propertyAddress: property_address,
        city: property_city || "London",
        bedrooms: Number(bedrooms) || 2,
        dashboardUrl,
        rentLow: Number(rent_low) || 0,
        rentMarket: Number(rent_market) || 0,
        rentPremium: Number(rent_premium) || 0,
        comparables: (comparables || []).map((c: { address: string; rent: number }) => `${c.address} — $${c.rent?.toLocaleString()}/mo`),
      });
      subject = `Market analysis for ${property_address} — Prospera Properties`;
    } else {
      html = onboardEmail1Welcome({
        ownerName: owner_name,
        propertyAddress: property_address,
        dashboardUrl,
        hasTenant: has_tenant !== false,
        rentLow: rent_low ? Number(rent_low) : undefined,
        rentMarket: rent_market ? Number(rent_market) : undefined,
        rentPremium: rent_premium ? Number(rent_premium) : undefined,
      });
      subject = `Welcome to Prospera, ${owner_name.split(" ")[0]} — let's get started`;
    }

    await resend.emails.send({
      from: "Ebin at Prospera <hello@prosperaproperties.co>",
      to: [owner_email],
      cc: [process.env.EBIN_EMAIL ?? "prosperapropertiess@gmail.com"],
      subject,
      html,
    });
  } catch (emailErr) {
    console.error("Welcome email failed:", emailErr);
  }

  return NextResponse.json({ token, welcome_email_sent: true });
}
