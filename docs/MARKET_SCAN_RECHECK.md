# Weekly scan: re-check old ads

For whoever fills the "London Rent Market Data" Sheet (`Listings` tab) each week.

## Why

Right now the scan only adds new ads. It never looks at old ones again. That means we can't tell:

- which ads came down (likely rented), or how long they stayed up
- which landlords lowered their price

Re-checking fixes both. These are the numbers owners care about most.

## What to do every week

1. **Add new ads the same way as now.** For a new row, set `last_seen` to the same date as `first_seen` and `listing_state` to `active`.
2. **Re-open every old row whose `listing_state` is `active`.** Use its `url`.
   - **Ad is still up:** set `last_seen` to today's scan date (YYYY-MM-DD). If the price changed, put the new price in `price` and add the change to `price_history` (see below).
   - **Ad is gone** (removed, "no longer available", 404, or marked rented): set `listing_state` to `gone` and `gone_date` to today's scan date. Leave `last_seen` alone.
   - **Couldn't check** (blocked, timed out, needs a login): change nothing on that row. Never mark an ad `gone` unless you saw that it's gone.
3. **Never delete rows.** Old rows are the history.

## New columns

Add these to the right of the current columns. The import reads columns by header name, so their position doesn't matter.

| Column | Values | Example |
|---|---|---|
| `listing_state` | `active` or `gone` | `active` |
| `gone_date` | YYYY-MM-DD, blank while active | `2026-12-18` |
| `price_history` | `date:price` pairs, separated by `;`, oldest first, starting with the first price | `2026-11-12:2100;2026-11-26:1995` |

`last_seen` already exists. Today it's always the same as `first_seen`, or blank. Once this starts, it should move forward every week the ad is still up.

Leave the existing `status` column (`repost`, `check_basis`) as it is. Don't put `active`/`gone` in it.

## What the report does with it

After two weeks of re-checks, the website can turn these back on:

- "Are landlords cutting prices?": the share of ads that lowered their price, and by how much
- "Does pricing high make a home sit?": homes priced above typical vs at or below, still up two weeks later
- How many days a typical ad stays up

Until then, the report shows those panels as "Coming soon". It doesn't show numbers it can't back up.
