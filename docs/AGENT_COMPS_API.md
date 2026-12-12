# Marketplace Comps API (for Muse)

> **This is the main source for every landlord call.** Ebin takes a call, presses Start, and the
> rental analysis waits for your Facebook Marketplace ads before it shows him a price. He calls
> the owner back in about 5 minutes, so speed matters, and so does detail: send every similar ad
> you can find (aim for 10+), with everything the ad says.

When Ebin adds a landlord, he clicks **Ask Muse (Marketplace)** on the Add a
Landlord form. That creates a comps request. Muse searches Facebook Marketplace
for similar rentals and posts them back. They fill into the rental analysis
the owner gets (comparables + rent range).

**Base URL:** `https://api.prosperaproperties.co`
**Auth:** `Authorization: Bearer pk_live_...` with the `leasing` scope.

## How Muse finds out
Muse can't receive pings, so it checks: `GET /api/bot/comps` every few minutes while it's running.
That lists open requests, oldest first. Each one includes `lat`/`lng` for the owner's home (when known) and
`home_summary`: what the home has (parking, condition, notes).

## What to search for
The owner's analysis shows comps grouped as **"Within 1 km"** and **"Within 5 km"**, each linked to its ad.
- Aim for **2–3 listings within 1 km** and **3–5 within 5 km**. Same bedrooms, same type, listed in the last 30 days.
- Use Marketplace's location filter centred on the home's address (or `lat`/`lng`).

## GET /api/bot/comps
```json
{ "requests": [{ "id": "uuid", "status": "pending", "address": "93 Toulon Cres", "city": "London",
  "bedrooms": 3, "bathrooms": 1.5, "property_type": "Townhouse", "asking_rent": null, "notes": null,
  "created_at": "..." }] }
```

## POST /api/bot/comps/:id
1. Optional: claim it first so Ebin sees "Muse is searching…": `{ "status": "working" }`
2. Post the results:
```json
{
  "comps": [
    { "address": "Toulon Cres & Highbury Ave, London", "rent": 2350, "bedrooms": 3, "bathrooms": 1.5,
      "property_type": "Townhouse", "days_listed": 6, "url": "https://www.facebook.com/marketplace/item/...",
      "lat": 42.9921, "lng": -81.2049,
      "description": "<the full ad text, copied as written>", "notes": "Nicer kitchen than ours" }
  ],
  "summary": "8 similar 3-bed townhouses in East London listed $2,150 to $2,500. Most exclude utilities. Two have sat 3+ weeks at $2,500."
}
```
More detail you can send on each comp (all optional, send whatever the ad shows):
```json
{ "title": "Bright 3 bed townhouse near Fanshawe", "sqft": 1250,
  "laundry": "in-unit | shared | none", "parking": "garage | driveway | street | none",
  "utilities": "included | some | extra", "pets": "allowed | no pets | ask",
  "furnished": false, "available": "January 1", "listed_date": "2026-12-08",
  "photos": ["https://... first photo url"], "seller": "owner | company | agent" }
```

Rules:
- Send 3–25 comps. More is better: aim for 10+. Pick the closest matches: same bedrooms, same type, same part of the city, listed in the last 30 days.
- `address` and `rent` (monthly, $300–$20,000) are required. Use the most exact location the ad shows: street address, else cross-streets.
- `lat`/`lng`: send them if you can read them (map pin). If not, the website looks up `address`, so make it specific
  ("Toulon Cres & Highbury Ave"), not "East London".
- `description`: paste the **full ad text**. The website reads it and writes the owner a one-line comparison
  ("Has: garage, utilities included. Doesn't have: backyard."). No description means no comparison.
- `url`: always include it. The owner and Ebin both tap through to the real listing.
- Only real listings you saw. Never invent or estimate a comp.
- `rent_low` / `rent_market` / `rent_premium` are optional. If left out, they're worked out from the comps (25th percentile, median, 75th).
- The website sorts comps nearest first, works out each one's distance, and adds `km` and `vs_home` to each comp.
- Returns `{ request, skipped }`. `skipped` counts comps dropped for missing address or rent.
- A cancelled request returns `409`.

## The website checks Muse's comps against our own scans
When comps are posted, the website compares them with every published Marketplace
scan we have (`check` on the request):
- **Same listing over time:** Marketplace item ids from `url` are matched across past scans.
  That shows how long a comp has sat and whether its price dropped, which usually means it's priced too high.
  **Always include the Marketplace `url`** so this works.
- **Where each rent sits:** low, typical or high compared with our latest scan for the same bedrooms (and type when there are enough).
- **Overall:** the comps' median vs. our scan's median, plus the median scan by scan.
  More than 7% apart gets flagged for Ebin to take a second look.
