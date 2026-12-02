# Landlords API (for Muse / other bots)

One folder per owner, and each home's checklist:
1. analysis
2. agreement
3. dashboard
4. photos
5. listed
6. weekly updates
7. applicants
8. move-in

Bots can read it and help move it along. **Bots never email an owner.** Making
dashboards, sending links and sending updates stay with Ebin.

**Base URL:** `https://api.prosperaproperties.co` (use this, not the bare domain).
**Auth:** `Authorization: Bearer pk_live_...` with the `leasing` scope.
Every call is logged in `api_key_activity`.

## GET /api/bot/landlords
```json
{
  "landlords": [{
    "key": "owner@email.com", "name": "Zad", "email": "...", "phone": "...",
    "account_id": "uuid", "dashboard_url": null,
    "homes": [{
      "address": "97 Inkerman Street", "city": "London",
      "property_id": "uuid", "placement_id": "uuid", "onboarding_id": "uuid",
      "listing_status": "published", "listing_url": "https://...",
      "next": "Weekly updates: none sent yet",
      "steps": [{ "key": "listed", "label": "Listed + owner told", "done": true,
                  "date": "2026-12-01T...", "detail": null, "action": null }]
    }]
  }],
  "unowned": [ /* live or rented listings with no owner connected, same home shape */ ]
}
```

What the fields mean:
- `steps[].key` is one of: `analysis, agreement, dashboard, photos, listed, weekly, applicants, moved_in`.
- `action` is what Ebin can do about a step right now (`create_dashboard`, `send_welcome`, `send_listed`). It's for information only: bots can't run these.
- `dashboard_url` (the owner's private link) is always `null` for bots.

## POST /api/bot/landlords/prep
Tick a preparation item on the owner's dashboard.
```json
{ "placement_id": "uuid", "item": "walkthrough", "status": "completed",
  "notes": "Done with the owner", "completed_on": "2026-12-02" }
```
- `item` is `walkthrough`, `photos`, `lawn_sign` or `floor_plan`. "Listing" ticks itself when the home is published.
- `status` is `not_started`, `in_progress`, `completed` or `not_applicable`.

## POST /api/bot/landlords/next-action
Set what happens next. It shows on the owner's dashboard.
```json
{ "placement_id": "uuid", "next_action": "Lower rent to $2,295 if no showings by Friday",
  "next_action_owner": "Prospera", "next_action_due": "2026-12-06" }
```

## POST /api/bot/landlords/updates
Write or improve **this week's** owner update **as a draft**. Ebin reviews it
and sends it. Posting again updates the same draft. If this week's update
was already sent, you get `409`.
```json
{ "placement_id": "uuid",
  "summary": "Plain-words summary for the owner (required)",
  "recommendations": "...", "prospect_feedback": "...", "market_feedback": "...",
  "action_items": [{ "item": "Refresh the first photo", "owner": "Prospera", "due": "Dec 5" }] }
```
Rules for the text:
- Use only facts from `/api/bot/leasing` and `/api/bot/landlords`. Never invent numbers or quotes.
- Leave out prospects' names and anything about protected grounds (family status, age, religion, origin, disability, public assistance).

## Also useful
- `GET /api/bot/leasing`: each live home's numbers. See AGENT_LEASING_API.md.
- `POST /api/bot/leasing/weekly`: the week's numbers from Marketplace, phone and so on.
- `POST /api/bot/leasing/showings`: log a showing.
