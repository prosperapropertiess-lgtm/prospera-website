# Leasing Command Centre API (for Muse / other bots)

Every live home as its own sales pipeline: commission at stake, days on
market, views, inquiries, qualified leads, showings, applications, approvals
and showing feedback, plus a one-line "where to investigate". Bots can also
log showings and weekly numbers from outside the website. It's the same data
as the leasing panel on `/admin/properties` (right side, per home).

**Base URL:** `https://api.prosperaproperties.co` (use this, not the bare domain;
the bare domain redirects and drops the Authorization header).

**Auth:** `Authorization: Bearer pk_live_...`. The key must have the `leasing`
scope. Every call is logged in `api_key_activity`.

## GET /api/bot/leasing
All live homes, problem homes first. Optional `?property_id=<uuid>` for one home.

```json
{
  "generated_at": "2026-12-02T14:00:00Z",
  "totals": { "live_homes": 5, "potential_commission": 12575, "avg_days_on_market": 18,
              "inquiries": 9, "showings_completed": 4, "applications": 2,
              "approved_applicants": 0, "needs_attention": 3 },
  "homes": [{
    "property_id": "uuid", "title": "...", "address": "97 inkerman street", "city": "London",
    "slug": "...", "rent": 1495, "bedrooms": 2, "bathrooms": 1,
    "live_since": "2026-11-20T...", "days_on_market": 12,
    "potential_commission": 1495,
    "funnel": { "listing_views": 140, "inquiries": 3, "qualified_leads": 2,
                "showings_booked": 2, "showings_completed": 1, "no_shows": 1,
                "applications": 0, "approved_applicants": 0 },
    "from_weekly_totals": { "views": 120, "inquiries": 1, "qualified_leads": 1, "showings_booked": 0, "showings_completed": 0, "applications": 0 },
    "weeks": [{ "week_start": "2026-11-30", "views": 120, "inquiries": 1, "qualified_leads": 1, "showings_booked": 0, "showings_completed": 0, "applications": 0, "notes": "Marketplace" }],
    "last_7_days": { "inquiries": 1, "showings_completed": 1, "applications": 0 },
    "unreviewed_inquiries": 1,
    "feedback": { "reports": 2, "interested": 0, "maybe": 1, "not_interested": 0,
                  "objections": [{ "key": "price", "label": "Price", "count": 1 }],
                  "latest_notes": [{ "at": "...", "note": "Liked it, thought it was a bit high" }] },
    "health": "problem",
    "investigate": "140 views but 3 inquiries. People look and move on: check price, first photo and headline."
  }]
}
```

How the numbers are counted:
- Counts start from when the home went live (`live_since`).
- Website views are all-time. Weekly numbers entered by hand are added on top, and `from_weekly_totals` shows that part.
- `potential_commission` is one month's rent.
- `qualified_leads` counts viewing requests that weren't marked "not a fit", plus the weekly numbers.
- `applications` counts applications made on the site, plus the weekly numbers.
- `showings_booked` counts each person once, across FieldOps bookings, viewings, booked viewing requests and showing reports, plus the weekly numbers.
- `health` is `problem`, `watch` or `good`.

## POST /api/bot/leasing/showings
Log one showing.

```json
{ "property_id": "uuid", "showing_at": "2026-12-02T18:00:00-05:00",
  "viewer_name": "Jane D", "viewer_email": "jane@example.com",
  "showed_up": true, "interest": "maybe",
  "objections": ["price", "parking"], "notes": "Wants a spot for 2 cars" }
```

Field rules:
- Only `property_id` is required.
- `showed_up` defaults to `true`. With `false` it's a no-show, and `interest` and `objections` are ignored.
- `interest` is `yes`, `maybe` or `no`.
- `objections` can include: `price, size, layout, condition, location, parking, laundry, utilities, pets, move_in_date, other`.

Returns `201 { report }`.

## POST /api/bot/leasing/weekly
A home's numbers for one week, typed in by hand or sent by a bot. Most
leasing happens off the website (Facebook Marketplace, Kijiji, phone, walk-ins),
so this is the main way numbers get in. Every field is optional.

```json
{ "property_id": "uuid", "week_start": "2026-11-30",
  "views": 120, "inquiries": 6, "qualified_leads": 3,
  "showings_booked": 2, "showings_completed": 1, "applications": 1,
  "notes": "Marketplace" }
```

`week_start` can be any date. It's rounded to the Monday that starts that
week, and defaults to this week. A field you send replaces that week's value
(it isn't added on top). A field you leave out keeps its saved value. Returns `{ week }`.

### Logging one lead at a time: `"add": true`
When a Facebook message, Kijiji email or phone call comes in, send only what changed
with `"add": true`. The numbers are added on top of the week's saved totals and the
note is appended. You don't need to read the current totals first.

```json
{ "property_id": "uuid", "add": true, "inquiries": 1, "notes": "FB: Sam, asked about parking" }
```

The admin screen marks weeks last updated by Muse with a "Muse" tag.

## Changing price or status (Listings API)
Price and status live on the listing itself. Use the Listings API (`listings` scope,
see `AGENT_LISTINGS_API.md`):

- New price: `PATCH /api/listings/:property_id` with `{ "price": 3595 }`
- Take down or mark rented: `{ "status": "draft" | "rented", "confirm_unpublish": true }`. Only do this when Ebin asks.

Facebook Marketplace has no API. After a price change, give Ebin the new price
and the Marketplace text so he can update the post by hand.
