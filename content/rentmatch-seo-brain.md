# Rentmatch SEO Brain

## Mission and scope
- Publication: Rentmatch, operated by Prospera Properties.
- Audience: Renters in London, St. Thomas, Strathroy and Ontario.
- Goal: Useful renter search coverage and newsletter readership.
- Cadence: one scheduled task — new article Tue/Thu/Sat/Sun; optimization pass Monday.
- Route: content/blog/ with `audience: renters` → residents.prosperaproperties.co/blog/<slug> (only there; www redirects)
- Image library: content/seo-instructions.md (Unsplash URLs, 12 images)
- Verified newsletter CTA URL: no standalone subscribe page. `app/residents/_components/NewsletterForm.tsx` is embedded on the residents home page (`/`), `/homes` and `/guide/9-mistakes`. Unverified as a link target with an anchor; use plain-text invitations or link `/` until a subscribe route exists.
- Verified rental listings URL: `/homes` (app/residents/homes/page.tsx). The residents blog post template already shows a "See available homes" button to `/homes`.
- Verified renter tools: `/tools`, `/tools/rental-cost`, `/tools/move-in-budget`, `/tools/compare-homes`; guide: `/guide/9-mistakes`.
- Supported categories / schema: frontmatter fields read by lib/blog.ts PostMeta: title, excerpt, date, category, readTime, featuredImage, newsletterHook (landlord only), audience, author. Renter categories in lib/blog-audience.ts: "Renter Guides", "Tenant Tips", "Renter Resources"; other renter posts are whitelisted by slug ("Newcomers", "Neighbourhood Guides", "Ontario Law"). New posts: always `audience: renters`.

## Owner's pre-publish SEO checklist (every post)
1. One target keyword. 2. Keyword in slug > title > H1 > start of first sentence > an H2 > start of text under an H2. 3. No stuffing: full keyword only in slug/title/H1/first sentence; variations elsewhere. 4. Answer above the fold. 5. Skimmable visuals. 6. No block paragraphs. 7. Clear, concise sentences. 8. Title gives a reason to click. 9. OG title/description/image set. 10. Read-aloud proofread. Then submit to Google Search Console (manual).

## Published renter content
Verified from content/blog on 2026-12-26 (word counts via `wc -w`, whole file).

| Date | Slug | Cluster | Geography | Primary keyword | Words | Review trigger |
|---|---|---|---|---|---:|---|
| 2026-08-01 | fanshawe-college-off-campus-housing-guide | Students | London | Fanshawe College off-campus housing | 2763 | Rent ranges dated 2026; recheck before Aug 2027 |
| 2026-08-03 | western-university-off-campus-housing-guide | Students | London | Western University off-campus housing | 3343 | "2026" in title; refresh for 2027 school year |
| 2026-08-04 | best-neighbourhoods-london-ontario-renters | Local living | London | best neighbourhoods London Ontario renters | 2957 | "2026" in title; rent ranges |
| 2026-08-07 | moving-to-london-ontario-newcomer-rental-guide | Newcomers | London | moving to London Ontario newcomer rental | 2509 | "2026" in title |
| 2026-08-10 | how-to-rent-an-apartment-ontario-first-time-guide | Finding a rental | Ontario | how to rent an apartment Ontario | 2389 | Standard lease / RTA changes |
| 2026-12-28 (rewritten for renters; orig. 2026-09-07) | can-landlord-evict-tenant-ontario-2026 | Rights / eviction | Ontario | can a landlord evict a tenant Ontario | 2485 | Bill 60 changes (in force 2026-09-21); LTB form versions; slug has "2026" (never change) |
| 2026-12-26 | rental-scams-london-ontario | Applications and scams | London + Ontario law | rental scams in London Ontario | ~2235 | CAFC reporting URL/phone; OnLand fees; RTA s.106/134 |
| 2026-12-26 | no-heat-in-apartment-ontario | Repairs and safety | Ontario + London PH-6 | no heat in apartment Ontario | 2046 | Each fall: PH-6, LTB fees, RHEU/Legal Aid numbers |
| 2026-12-26 | how-much-rent-can-i-afford-ontario | Costs | Ontario | how much rent can I afford | 1984 | CMHC/StatCan definitions; OHRC income rules |
| 2026-12-26 | splitting-rent-with-roommates | Roommates | Ontario | how to split rent with roommates | 2211 | Small Claims limit; LTB Guideline 21 |
| 2026-12-26 | apartment-viewing-checklist | Finding a rental | Ontario + London | apartment viewing checklist | 2473 | Fire Code CO-alarm rules (changed 2026-01-01); London rental licensing scope |
| 2026-12-26 | rental-credit-check-ontario | Applications | Ontario | rental credit check Ontario | 2193 | FCAC/OPC pages; OHRC policy updates |
| 2026-12-26 | setting-up-utilities-london-ontario | Costs / moving in | London (+ Entegrus for St. Thomas/Strathroy) | setting up utilities in London Ontario | 2300 | OEB deposit rules; OER/OESP program changes |
| 2026-12-26 | living-in-london-ontario-without-a-car | Local living | London | living in London Ontario without a car | 2004 | BRT opening dates (late 2027 est.); LTC payment/app pilot (ends ~Aug 2027); student passes |
| 2026-12-26 | landlord-wont-fix-repairs-ontario | Rights / repairs | Ontario + London | landlord won't fix repairs Ontario | 2460 | LTB fees; Bill 60 provisions once in force |
| 2026-12-26 | rent-increase-ontario-2027-tenants | Rights / costs | Ontario | rent increase Ontario 2027 | 1973 | Annual: new guideline ~summer 2027 (refresh or new 2028 post) |
| 2026-12-26 | first-apartment-checklist-ontario | Moving in | Ontario | first apartment checklist | 2139 | ServiceOntario address-change rules |
| 2026-12-26 | moving-out-checklist-ontario-tenant | Moving out | Ontario | moving out checklist Ontario | 2082 | N9 form versions; RTA s.43 |
| 2026-12-27 | condensation-on-apartment-windows | Repairs and safety / daily life | Ontario + London | condensation on apartment windows | ~2250 body | Health Canada mould guide updates; LTB fees; London rental-concern portal |
| 2026-12-29 | water-leak-in-apartment-ontario | Repairs and safety / insurance | Ontario + London | water leak in apartment (Ontario) | 2,401 body | London water line 519-661-4739; LTB fees; ESA guidance |
| 2026-12-31 | do-i-need-tenant-insurance-ontario | Costs / rights (insurance) | Ontario | do I need tenant insurance (Ontario) | ~2,120 body | Standard lease form revisions (s.11 wording); Steps to Justice insurance pages |

## Cluster coverage and gaps
- Finding a rental: first-time guide (Ontario). Gaps: comparing two apartments, tour checklist, best time to rent in London.
- Applications and screening: scams guide (2026-12-26). Gaps: documents needed, credit check, no credit/guarantor, rejection reasons.
- Rent, costs and budgeting: none yet. Gaps: how much rent can I afford, true move-in cost, utilities, tenant insurance (renter angle). Tools exist to support these.
- Rights, leases and eviction: eviction piece (written from landlord perspective; see EDIT QUEUE). Gaps: tenant's N9 notice (renter angle), landlord entry, rent increase guideline 2027, deposits.
- Repairs, maintenance and safety: (2026-12-27) no heat, landlord won't fix, condensation on windows. Remaining gaps: pests/bedbugs (renter angle), CO alarms, leaks/water damage, extreme heat (summer).
- (old note) Repairs, maintenance and safety: none. Gaps: landlord won't fix it, no heat (renter angle; landlord job published minimum-heat-rental-london-ontario on 2026-12-26 — avoid same keyword), mould, pests.
- Local living and neighbourhoods: best neighbourhoods (London). Gaps: St. Thomas, Strathroy, living without a car.
- Students, newcomers and accessibility: Western, Fanshawe, newcomer guides. Gaps: accessibility, seniors.
- Roommates, family, pets and daily life: none.
- Moving in and out: none. Gaps: move-in inspection photos, utilities setup, move-out cleaning.
- Original data and market reports: none (no verified Prospera dataset available).

## Prioritized unpublished backlog
Scores are editorial judgments; no keyword-volume tool was available (Ahrefs/Similarweb connectors failed to connect on 2026-12-26).

| Candidate keyword | Intent | Cluster | Geography | Evidence / gap | Score | Status |
|---|---|---|---|---|---:|---|
| rental scams London Ontario | Avoid / recover from scam | Applications and scams | London | Only sub-sections in 3 renter posts; renter-only intent; CAFC + Competition Bureau guidance | 84 | Published 2026-12-26 |
| how much rent can I afford Ontario | Budget | Costs | Ontario/London | No renter cost content; supports /tools/rental-cost | 78 | Published 2026-12-26 |
| tenant insurance Ontario (renter angle: is it required, what it covers) | Decide / buy | Costs | Ontario | Landlord post compares landlord vs tenant insurance; renter how-to intent distinct | 70 | Backlog — check overlap with landlord-insurance-vs-tenant-insurance-ontario |
| documents needed to rent an apartment Ontario | Prepare application | Applications | Ontario | Partly in first-time guide; deeper checklist intent | 68 | Backlog — check cannibalization with first-time guide |
| move-in inspection checklist Ontario renters | Protect self at move-in | Moving in | Ontario | Partly covered inside first-apartment-checklist-ontario; standalone only if distinct intent holds | 72 | Backlog (check cannibalization) |
| what a rental credit check shows Canada | Understand screening | Applications | Canada/Ontario | No coverage; Equifax/TransUnion sources | 66 | Published 2026-12-26 as rental-credit-check-ontario |
| renting in St. Thomas Ontario | Local guide | Local living | St. Thomas | No St. Thomas content; needs verified local facts | 62 | Backlog — research local sources first |
| landlord entry rules Ontario (tenant) | Rights | Rights | Ontario | Likely landlord overlap; check first | 58 | Backlog |
| tenant insurance Ontario renters: what it covers | Decide / buy | Costs | Ontario | Mentioned in 4 new posts without a dedicated guide | 70 | Backlog (check landlord overlap) |
| renting in St. Thomas Ontario | Local guide | Local living | St. Thomas | Entegrus verified as utility; needs transit/licensing facts | 62 | Backlog |
| how to give notice to end a tenancy (N9) tenant | Rights | Moving out | Ontario | Partly in moving-out checklist; landlord n9 post exists | 55 | Hold (cannibalization risk) |
| Ontario Fire Code CO alarm rules for renters (2026 change) | Safety | Safety | Ontario | CO rules changed 2026-01-01; only a short section in the viewing checklist | 68 | Backlog |
| condensation on apartment windows | Fix / who's responsible | Repairs / daily life | Ontario + London | Seasonal (winter); no renter or landlord post on condensation; landlord mould post is landlord-angle | 77 | Published 2026-12-27 |
| bed bugs in apartment Ontario (tenant) | Fix / rights | Repairs | Ontario + London | Landlord pest-control post exists (landlord angle); renter steps + MLHU guidance | 66 | Backlog — check overlap with pest-control-ontario-rentals |
| can my landlord enter without notice Ontario (tenant) | Rights | Rights | Ontario | Landlord post landlord-entry-rights-ontario exists; renter intent distinct but high overlap risk | 55 | Hold |
| water leak in apartment what to do Ontario | Urgent fix | Repairs / insurance | Ontario | Winter burst pipes; ties to tenant insurance topic | 74 | Published 2026-12-29 |
| dehumidifier vs humidifier for apartments | Daily life | Daily life | Canada | Follow-up to condensation post; Health Canada humidifier guidance | 50 | Backlog (may fold into Monday update instead) |
| do I need tenant insurance Ontario (renter angle: required by lease? what it covers, sewer backup add-on) | Decide / buy | Costs | Ontario | Now referenced by leak post with no renter insurance guide to link; landlord post is landlord-angle | 74 | Published 2026-12-31 |
| frozen pipes in apartment (renter) | Prevent / fix | Repairs / winter | London | London 24/7 water line verified; may be better as Monday expansion of leak post than a new post (cannibalization risk) | 52 | Hold |
| upstairs neighbour noise / leaks in condo rentals (who to contact: landlord vs condo board) | Rights | Daily life | Ontario | Leak post touches condo-unit chain; needs Condo Act research | 55 | Backlog |
| renting in St. Thomas Ontario: utilities, by-law contacts, transit | Local guide | Local living | St. Thomas | Still no St. Thomas-specific post; leak post had to fall back to "contact your municipal by-law office" | 62 | Backlog — research St. Thomas property standards contact |
| carbon monoxide alarm rules for renters Ontario | Safety / rights | Safety | Ontario | Fire Code CO changes in force 2026-01-01; winter heating season; only a short section in the viewing checklist; landlord fire-safety post is landlord-angle | 70 | Backlog — next candidate |
| bed bugs in apartment what to do (renter) | Fix / rights | Repairs | Ontario + London (MLHU) | Landlord pest-control post covers duties; renter first steps + prep + T6 route absent | 64 | Backlog |
| moving in winter Ontario tips (renter) | Plan move | Moving | London | Jan/Feb moves; elevator bookings, snow, utility start; check overlap with first-apartment-checklist | 55 | Backlog |
| proof of tenant insurance / what to send your landlord | Do | Costs | Ontario | Now covered as a section in do-i-need-tenant-insurance-ontario; don't make a separate post | 30 | Rejected (would cannibalize) |

## EDIT QUEUE (for Monday optimization)
Updated 2026-12-28. Audit: 20 renter posts, none under 1,500 words (smallest ~2,030). Rows marked DONE stay for history.

| URL | Words | Issue (thin, outdated fact, missing links, checklist gap) | Priority |
|---|---:|---|---|
| /blog/do-i-need-tenant-insurance-ontario | ~2120 | New 2026-12-31: needs 2+ inbound links (see linking table). Section 11/15 wording and Steps to Justice claims checked via search extracts only (ontario.ca, stepstojustice.ca, canada.ca fetch blocked); re-confirm when a fetch is possible. | High |
| /blog/first-apartment-checklist-ontario | 2181 | Its FAQ "Do I need tenant insurance in Ontario?" overlaps the new dedicated post; shorten the FAQ answer and link to /blog/do-i-need-tenant-insurance-ontario (avoid the exact keyword in the FAQ heading). | High |
| /blog/water-leak-in-apartment-ontario | 2401 | New 2026-12-29: needs 2+ inbound links (see linking table). LTB brochure and london.ca pages could not be fetched; re-confirm 519-661-4739 and T6 fee wording when a fetch is possible. | High |
| /blog/western-university-off-campus-housing-guide, /blog/best-neighbourhoods-london-ontario-renters, /blog/moving-to-london-ontario-newcomer-rental-guide | 3385 / 3057 / 2594 | Titles say "(2026)" and body rent ranges are labelled 2026. Refresh rent ranges from a current CMHC/official source, then update title year. Don't just swap the year. | High (next Monday) |
| Older renter posts (Western, Fanshawe, first-time, newcomer, neighbourhoods) | — | Use em dashes heavily and some long paragraphs (pre-checklist era); checklist items 6/7 partially failing. Do one post per week: split block paragraphs, answer-first intro. | Medium |
| Older renter posts | — | Featured images not from the seo-instructions library (photo-1502672260, 1600607687, 1616486338, 1560518883, 1484154218). They are valid Unsplash images, so left alone; swap to library URLs only if a share preview breaks. | Low |
| Older renter posts | — | Hidden `<!-- INTERNAL LINK ... -->` HTML comments still reference /listings and landlord slugs. Invisible to readers; clean up during each post's checklist pass. | Low |
| /blog/moving-to-london-ontario-newcomer-rental-guide | 2594 | "Legitimate landlords in Ontario do not charge application fees ... it's illegal" is stronger than the verified wording in rental-scams-london-ontario (s.134 bars most fees; treat as red flag). Soften to match. | Medium |
| /blog/fanshawe-college-off-campus-housing-guide | 2811 | LTC route numbers (4, 10, 27) and travel times unverified since Aug 2026; check against LTC. | Medium |
| DONE 2026-12-28: can-landlord-evict-tenant-ontario-2026 rewritten for renters; condensation inbound links; scam links in 4 posts; /listings + /tenants links → /homes /contact; audience: renters added to 5 older posts; newcomer prepay advice softened | — | — | Done |
| /blog/condensation-on-apartment-windows | ~2250 | New 2026-12-27: needs 2+ inbound links (from landlord-wont-fix-repairs-ontario, no-heat-in-apartment-ontario, apartment-viewing-checklist) | High |
| /blog/can-landlord-evict-tenant-ontario-2026 | 2055 | Listed as tenant-facing but addressed to landlords ("You cannot evict..."); links to 10 landlord-only posts that redirect to www. Rewrite intro/links for renters or log for owner decision. Don't change slug. | High |
| /blog/how-to-rent-an-apartment-ontario-first-time-guide | 2389 | 0 internal renter links; add link to rental-scams-london-ontario in "A note on scams" | High |
| /blog/moving-to-london-ontario-newcomer-rental-guide | 2509 | 0 internal renter links; scam section should link to rental-scams-london-ontario | High |
| /blog/western-university-off-campus-housing-guide | 3343 | 0 internal renter links; scam section → rental-scams-london-ontario; "2026" year in title | Medium |
| /blog/fanshawe-college-off-campus-housing-guide | 2763 | 0 internal renter links; scam section → rental-scams-london-ontario | Medium |
| /blog/best-neighbourhoods-london-ontario-renters | 2957 | 0 internal renter links; rent ranges and "2026" need refresh check | Medium |
| All older renter posts | — | Missing `audience: renters` frontmatter (rely on category/slug whitelist). Adding it is a safe content-only fix. Several link to `/listings`, `/contact`, `/tenants#find-your-place` (www routes); verify these resolve on residents or switch to `/homes`. | Medium |
| /blog/moving-to-london-ontario-newcomer-rental-guide | 2509 | "Offer to prepay rent" advice is less careful than rental-credit-check-ontario (voluntary prepayment rules unclear); review and soften. | High |
| Scam sections in first-time, newcomer, Western, Fanshawe guides | — | Link to rental-scams-london-ontario; link first-time guide to first-apartment-checklist-ontario and apartment-viewing-checklist | High |
| All 2026-12-26 catch-up posts | — | Each has 3–5 outbound links but few inbound; add 2+ inbound links each on Monday | High |
| (landlord, owner only) how-much-rent-increase-allowed-ontario-2026, rent-increase-ontario-guidelines | — | State the 2026 guideline as 2.5%; official figure is 2.1% (news.ontario.ca release 1006132). Landlord files are off-limits to this job; reported to owner. | Owner |

## Internal linking opportunities
The first four rows are open as of 2026-12-28. The older rows below them were completed on 2026-12-28 unless the first rows say otherwise.

| From | To | Why useful |
|---|---|---|
| first-apartment-checklist-ontario | do-i-need-tenant-insurance-ontario | "Tenant insurance" section and FAQ (open, added 2026-12-31) |
| water-leak-in-apartment-ontario | do-i-need-tenant-insurance-ontario | Insurance section / "Call your tenant insurance company" step (open) |
| how-much-rent-can-i-afford-ontario | do-i-need-tenant-insurance-ontario | "A note on insurance" paragraph (open) |
| splitting-rent-with-roommates | do-i-need-tenant-insurance-ontario | Roommates each need a policy (open) |
| moving-out-checklist-ontario-tenant | do-i-need-tenant-insurance-ontario | Cancel/transfer policy on move-out (optional) |
| landlord-wont-fix-repairs-ontario | water-leak-in-apartment-ontario | Leak/mould examples; "what your landlord has to fix" section (open, added 2026-12-29) |
| condensation-on-apartment-windows | water-leak-in-apartment-ontario | "Condensation vs a leak" distinction (open) |
| no-heat-in-apartment-ontario | water-leak-in-apartment-ontario | Cold unit → frozen pipes (open) |
| first-apartment-checklist-ontario | water-leak-in-apartment-ontario | "Find your water shut-off" item (open) |
| rental-scams-london-ontario | apartment-viewing-checklist, rental-credit-check-ontario | Still open: verification and SIN privacy |
| splitting-rent-with-roommates, how-much-rent-can-i-afford-ontario | can-landlord-evict-tenant-ontario-2026 | Unpaid rent → N4 consequences |
| moving-out-checklist-ontario-tenant | can-landlord-evict-tenant-ontario-2026 | N11 vs N9 context |
| first-apartment-checklist-ontario / setting-up-utilities-london-ontario | condensation-on-apartment-windows | Winter living tips (optional) |
| how-to-rent-an-apartment-ontario-first-time-guide | rental-scams-london-ontario | "A note on scams" paragraph is a natural anchor |
| moving-to-london-ontario-newcomer-rental-guide | rental-scams-london-ontario | Scam section; newcomers are a main target |
| western-university-off-campus-housing-guide | rental-scams-london-ontario | "Rental Scams to Watch For" section |
| fanshawe-college-off-campus-housing-guide | rental-scams-london-ontario | "What to Watch Out For" section |
| western / fanshawe guides | best-neighbourhoods-london-ontario-renters | Neighbourhood choice |
| best-neighbourhoods-london-ontario-renters | how-to-rent-an-apartment-ontario-first-time-guide | Next step after choosing an area |
| how-to-rent-an-apartment-ontario-first-time-guide | first-apartment-checklist-ontario, apartment-viewing-checklist, rental-credit-check-ontario | Next steps after applying |
| moving-to-london-ontario-newcomer-rental-guide | rental-credit-check-ontario, setting-up-utilities-london-ontario, living-in-london-ontario-without-a-car | Newcomer needs |
| western / fanshawe guides | splitting-rent-with-roommates, living-in-london-ontario-without-a-car | Students share and ride transit |
| best-neighbourhoods-london-ontario-renters | living-in-london-ontario-without-a-car | Transit-friendly areas |
| rental-scams-london-ontario | apartment-viewing-checklist, rental-credit-check-ontario | Verification and SIN privacy |
| landlord-wont-fix-repairs-ontario | condensation-on-apartment-windows | "Pests and mould" section: mould/moisture anchor |
| no-heat-in-apartment-ontario | condensation-on-apartment-windows | Winter companion piece (cold glass, steady heat) |
| apartment-viewing-checklist | condensation-on-apartment-windows | Checklist item "No drafts, condensation or water stains around windows" |
| first-apartment-checklist-ontario / setting-up-utilities-london-ontario | condensation-on-apartment-windows | Winter living tips (optional) |

## Session history (append-only)
### 2026-12-26 — Rental Scams in London, Ontario: 10 Red Flags and a Checklist
- Brain created from Appendix A this run (file was absent). Inventory backfilled from verified files only.
- Slug: rental-scams-london-ontario · Path: content/blog/rental-scams-london-ontario.md · URL: https://residents.prosperaproperties.co/blog/rental-scams-london-ontario
- Cluster: Applications and scams · Geography: London (local reporting, market context) + Ontario law · Audience: all renters, especially students, newcomers, people searching from away.
- Primary keyword: rental scams in London Ontario. Secondary: how to spot a rental scam; fake rental listing; rental deposit scam Ontario; can a landlord charge an application fee Ontario; damage deposit Ontario; what to do if scammed rental; Facebook Marketplace rental scam.
- Intent / gap: avoid and recover from rental fraud. Existing renter posts only had short scam sub-sections; no full guide with legal deposit rules + verification checklist + reporting steps.
- Candidates and scores: rental scams London (84), how much rent can I afford (78), move-in inspection checklist (72), tenant insurance renter angle (70), documents needed to rent (68). Picked scams: renter-only intent, strong official guidance, links to 5 existing renter posts.
- Research tools and limits: WebSearch only. WebFetch could not reach ontario.ca, antifraudcentre, stepstojustice or londonpolice.ca (blocked by session network policy), so claims were checked through search-result extracts of those official pages. No keyword volume or SERP-position data available; demand is inferred (recurring police/news/university warnings), not measured.
- Sources (checked 2026-12-26 via search extracts): RTA ontario.ca/laws/statute/06r17 (s.106 rent deposit, s.134 additional charges, landlord legal name/address); O. Reg. 516/06 s.17 (refundable key deposit); LTB Guide to the RTA (tribunalsontario.ca); ontario.ca standard lease guides + "Renting in Ontario: your rights" (standard lease for most private tenancies signed on/after 2018-04-30); Competition Bureau "Rental scam: no room for error" (canada.ca, 2018); CAFC report page (1-888-495-8501, online reporting, report even if not defrauded); OPC "Privacy in the landlord and tenant relationship" (SIN not required for a lease); OnLand (parcel register search for a fee; fees changed 2026-11-02 so no price quoted). London Police non-emergency 519-661-5670 taken from search extract of their contact page — re-verify Monday if londonpolice.ca becomes reachable.
- Internal links: best-neighbourhoods-london-ontario-renters, how-to-rent-an-apartment-ontario-first-time-guide, western-university-off-campus-housing-guide, fanshawe-college-off-campus-housing-guide, moving-to-london-ontario-newcomer-rental-guide; tools: /tools/compare-homes. CTA: /homes (verified route).
- Backlink ideas (Monday): add links to this post from the four scam sub-sections listed in Internal linking opportunities.
- Word count ~2,235 body; 11 min read; category Renter Guides; featured image: SCREENING library image (photo-1454165804606).
- Checklist: 10/10. Keyword in slug/title/H1/first sentence; H2 "How to spot a rental scam in London" with variation-led text below; answer in first two sentences; tables, numbered checklist, FAQ; paragraphs ≤3 sentences; excerpt 159 chars; read-aloud pass done.
- Validation: frontmatter parsed fields match PostMeta; no code changed. Review triggers: CAFC reporting changes, RTA amendments to s.134/s.106, OnLand fees.
- Next ideas: how much rent can I afford (Ontario, uses /tools/rental-cost); move-in inspection checklist; documents needed to rent.

### 2026-12-26 — One-time catch-up for missed runs (owner request)
- Owner asked to make up blocked runs from the paused "daily posts" schedule: Dec 12, 13, 15, 17, 18, 19, 20, 22, 23, 24, 25 (11 dates). Dec 26 was already covered by rental-scams-london-ontario (not duplicated). Checked origin/main first: none of these slugs existed; live site couldn't be checked from this session (proxy blocks residents host), so deployment is checked through GitHub/Vercel commit status.
- All posts dated 2026-12-26 (actual publication date, no backdating).
- Dec 12: no-heat-in-apartment-ontario (owner-supplied draft from the blocked Dec 12 run). Re-verified: O. Reg. 516/06 vital service Sept 1–June 15; LTB brochure 20°C; London PH-6 (20°C 6am–11pm / 18°C, Sept 15–June 15; tenant-supplied exception); London enforcement 519-661-4660 / enforcement@london.ca; Service London 519-661-2489; City says texts/emails count as written; MLEO contact within a few business days, inspections weekdays 8–4; T2/T6 $53 paper / $48 portal (tribunalsontario.ca forms-filing-and-fees); RHEU 1-888-772-9277 and Legal Aid 1-800-668-8258 (CLEO); Steps to Justice one-year lookback; Toronto heating-safety fact sheet. Edits: date, PH-6 link → london.ca/by-laws/vital-services-law-ph-6, LTB fees link, RHEU sentence narrowed to what was verified, 211 wording, added link to the repairs post.
- Dec 13–25 (10 new posts): how-much-rent-can-i-afford-ontario, splitting-rent-with-roommates, apartment-viewing-checklist, rental-credit-check-ontario, setting-up-utilities-london-ontario, living-in-london-ontario-without-a-car, landlord-wont-fix-repairs-ontario, rent-increase-ontario-2027-tenants, first-apartment-checklist-ontario, moving-out-checklist-ontario-tenant. Chosen to cover every cluster without duplicating renter or landlord intents (landlord posts on utilities, credit checks, repairs timing, N9, turnover were read to keep the angle renter-only).
- Research: WebSearch only (direct page fetching blocked for ontario.ca, tribunalsontario.ca, london.ca, oeb.ca, priv.gc.ca etc.). Claims checked via search extracts of official pages. Key verified facts: 2027 guideline 1.9% (ontario.ca/page/residential-rent-increases; Ontario Gazette July 2026), 2026 guideline 2.1% (news.ontario.ca 1006132); RTA s.43(1) notices on Board-approved form (N9); N9 60/28-day rules (LTB brochure); OPC SIN optional; CMHC 30% shelter-cost definition; OHRC: rent-to-income cut-offs not allowed outside subsidized housing; Enbridge Ontario FAQ (New Account Charge; deposits usually not required); Entegrus serves St. Thomas and Strathroy-Caradoc; LTC bike racks; VIA London station 205 York St.; GO pilot to London ended Oct 2023.
- Claims removed in review because they could not be confirmed: "since July 1, 2026 tenants must use an LTB form" (the form requirement is long-standing under s.43, not a July 2026 change); Bill 60 "pay 50% of arrears" rule (in-force status unconfirmed); Enbridge meter/one-year-ahead details sourced from US Enbridge pages; all utility rates, fares, CMHC London average rent, OER percentage, OESP amounts.
- Titles: removed "2026" from two titles (car-free guide, credit check) because the year ends in five days.
- Checklist: all 11 pass slug/title/first-sentence keyword placement, keyword H2, quick-answer table near top, ≤3-sentence paragraphs, excerpt 151–159 chars, library images, no body H1, 3–5 internal links (all existing slugs), 0 em dashes. Read-aloud pass done on opening paragraphs and every edited passage; full read-aloud done by each writer.
- Owner flags (not edited by this job): landlord posts how-much-rent-increase-allowed-ontario-2026 and rent-increase-ontario-guidelines state 2026 guideline 2.5% (official 2.1%); landlord bill-60-ontario-landlords may overstate in-force dates.
- Next ideas: tenant insurance for renters; CO alarm rules for renters; renting in St. Thomas.

### 2026-12-27 — Condensation on Apartment Windows: 8 Winter Fixes for Renters
- Mode: publishing (Sunday, America/Toronto).
- Slug: condensation-on-apartment-windows · Path: content/blog/condensation-on-apartment-windows.md · URL: https://residents.prosperaproperties.co/blog/condensation-on-apartment-windows
- Cluster: Repairs and safety / daily life · Geography: Ontario law + London contacts (St. Thomas/Strathroy: general by-law pointer only) · Audience: all renters, winter.
- Primary keyword: condensation on apartment windows. Secondary: window condensation in winter; how to stop condensation on windows; is condensation the landlord's responsibility Ontario; ideal indoor humidity winter; mould on window sill; condensation between window panes; ice on inside of window.
- Intent / gap: fix wet windows and know who is responsible. No renter or landlord post covers condensation (only one checklist line in apartment-viewing-checklist); landlord mould post is landlord-angle, different intent.
- Candidates and scores (editorial): condensation on apartment windows 77 (seasonal now, clear gap); tenant insurance for renters 72; documents needed to rent 66; CO alarm rules for renters 66; renting in St. Thomas 60 (insufficient verified local facts). Picked condensation for timeliness and zero overlap.
- Research tools and limits: WebSearch only. WebFetch blocked for canada.ca (DNS refused by session network policy); claims checked through search-result extracts of official pages. No keyword volume, SERP position or GSC data; demand is inferred (seasonal, common renter question), not measured. Ahrefs/Similarweb connectors failed to connect.
- Sources (checked 2026-12-27 via search extracts): Health Canada "Reduce humidity, moisture and mould" (30–50% RH, dehumidifier, range hood on high + back burner); Health Canada cool-mist humidifiers page (measure with a hygrometer); Health Canada "Guide to addressing moisture and mould indoors" (small area = 1 m² or less, max 3 patches; garbage bag folded ≈ 1 m²; water + dish detergent, no bleach; mask/goggles/gloves); RTA ontario.ca/laws/statute/06r17 s.20 and s.33; LTB Maintenance and Repairs brochure (tenant repairs damage beyond normal wear and tear; don't withhold rent); MLHU indoor safety page (no official indoor mould limits; testing not useful); London: CP-24 page, Service London rental-concern portal, enforcement@london.ca, 519-661-4660, info-for-tenants page (contact landlord first); Tribunals Ontario fees T6 $53 / $48 portal (verified 2026-12-26). CP-24's exact mould/dampness wording NOT verified, so the post doesn't claim CP-24 mentions mould.
- Claims deliberately left out: specific humidity number for very cold days (sources disagree); hygrometer/dehumidifier prices; N95 spec (non-federal source).
- Internal links (5): no-heat-in-apartment-ontario, landlord-wont-fix-repairs-ontario, moving-out-checklist-ontario-tenant, apartment-viewing-checklist, first-apartment-checklist-ontario. CTA: /homes (verified route app/residents/homes).
- Backlink ideas (Monday): see Internal linking opportunities rows added today.
- Word count ~2,250 body (2,416 incl. markup); 11 min read; category Renter Guides; featured image APARTMENT BUILDING library URL (photo-1545324418).
- Checklist: 10/10. Keyword in slug/title/H1/first sentence only; H2 "Is condensation on windows the tenant's or landlord's responsibility?" (variation) with "Window condensation" leading the text below; answer + fix in first screen; quick-answer table, responsibility table, numbered steps, sample message, labelled hypothetical; paragraphs ≤3 sentences (script-checked); excerpt 153 chars; title 61 chars with number + outcome; 0 em dashes; read-aloud pass done (removed an awkward line, softened one legal phrasing).
- Validation: frontmatter matches PostMeta fields; only the new post + this brain changed; no code touched. Review triggers: Health Canada guide revisions, LTB fee changes, London reporting portal changes.
- Next ideas: water leak in apartment (winter), bed bugs (renter angle), tenant insurance for renters.

### 2026-12-28 — Optimization run
- Mode: optimization (Monday, America/Toronto). Worked from fresh origin/main (71ed6d4).
- Audit: 20 renter posts (17 with `audience: renters` before the run + 3 whitelisted slugs). None under 1,500 words. Word counts: see Published table; older ones now Fanshawe 2811, Western 3385, first-time 2430, newcomer 2594, neighbourhoods 3057.
- Expansion / rewrite (top EDIT QUEUE item instead of thinnest, since nothing was thin): can-landlord-evict-tenant-ontario-2026, 2055 → 2485 words. Rewritten from landlord voice to renter voice. Old version had outdated or unverified claims: N4 14 days (now 7 for notices given on/after 2026-09-21), N13 "three months or right of first refusal" (wrong as stated), invented London LTB timelines, a "6-month retaliation presumption", "$25,000" fines, and 10 links to landlord posts that 404 on the residents site. New: title "Can a Landlord Evict a Tenant in Ontario? Your Rights, Step by Step" (67 chars), excerpt 154 chars, LEGAL/EVICTION library image, `audience: renters`, date 2026-12-28, quick-answer table, form table, what-to-do steps, hypothetical worked example, common mistakes, free legal help, FAQ. Slug unchanged (contains "2026"; never change).
- Facts verified 2026-12-28 (WebSearch extracts; tribunalsontario.ca not fetchable from this session): LTB operational update 2026-09-21 (N4 7 days; persistent late = >7 days late 3+ times in 6 months; N12 own-use with ≥120 days' notice no compensation, not purchaser N12s; 50% of claimed arrears paid to landlord ≥7 days before hearing to raise other issues, for landlord applications filed on/after 2026-09-21); ontario.ca/page/rental-housing-offences (fines up to $50,000 individual / $250,000 corporation); LTB lockout brochure; Steps to Justice (N12 landlord must be a person; Sheriff can enforce any time of year; Eviction Solution Explorer; Legal Aid 1-800-668-8258). Not verified, so phrased generally: N6/N7 notice periods, N13 compensation details, exact s.74 void-order timing.
- Checklist fixes: eviction post now passes 1–10 (keyword in slug/title/H1/first sentence; H2 "How eviction works in Ontario" variation; answer + table above fold; ≤3-sentence paragraphs; 0 em dashes; read-aloud pass done). Newcomer guide: "offer to pay months upfront" advice replaced with the verified, cautious wording used in rental-credit-check-ontario.
- Broken links fixed (5): /listings → /homes in Fanshawe, Western, newcomer, neighbourhoods; /tenants#find-your-place → /contact in Western and neighbourhoods (residents has /contact and /homes; /listings and /tenants 404 on the residents host). Plus the 10 landlord-slug links removed from the eviction post.
- `audience: renters` added to 5 older posts (Fanshawe, Western, first-time, newcomer, neighbourhoods). Display unchanged; makes audience explicit.
- Internal links added (from → to): newcomer → rental-scams, rental-credit-check, setting-up-utilities, living-without-a-car, best-neighbourhoods, can-landlord-evict; Fanshawe → rental-scams, best-neighbourhoods, splitting-rent, living-without-a-car, apartment-viewing-checklist; Western → same five; first-time → rental-scams, apartment-viewing-checklist, rental-credit-check, first-apartment-checklist, how-much-rent; neighbourhoods → living-without-a-car, first-time, how-much-rent, setting-up-utilities; landlord-wont-fix → condensation, can-landlord-evict; no-heat → condensation; apartment-viewing-checklist → condensation; rent-increase-2027 → can-landlord-evict. Total 31. Condensation (published this week) now has 3 inbound links; eviction rewrite has 4.
- Time-sensitive check: searched all renter posts for "14 days"/N4/compensation; only the eviction post had the old N4 rule. Titles with "(2026)" logged for refresh (rent ranges need a source first).
- Tools/limits: WebSearch only; WebFetch blocked for tribunalsontario.ca. No GSC, keyword or Ahrefs data (connector failed to connect). No type-check run (content-only change; no deps installed).
- Left for next week: see EDIT QUEUE (2026 title/rent refresh, application-fee wording in newcomer guide, LTC route check, older-post paragraph cleanup).

### 2026-12-29 — Water Leak in Apartment? 7 Steps for Ontario Renters
- Mode: publishing (Tuesday, America/Toronto). Worked from fresh origin/main (6f3ce5d).
- Slug: water-leak-in-apartment-ontario · Path: content/blog/water-leak-in-apartment-ontario.md · URL: https://residents.prosperaproperties.co/blog/water-leak-in-apartment-ontario
- Cluster: Repairs and safety / insurance · Geography: Ontario law + London water emergency and by-law contacts (St. Thomas/Strathroy: general by-law pointer) · Audience: all renters; seasonal (winter burst/frozen pipes).
- Primary keyword: water leak in apartment (Ontario). Secondary: what to do if ceiling is leaking in apartment; who pays for water damage in a rental Ontario; leak from upstairs apartment; burst pipe apartment; can landlord enter for emergency repair; does tenant insurance cover water damage.
- Intent / gap: urgent "what do I do now" plus "who pays". Landlord post water-damage-rental-unit-ontario-landlord (2026-12-23, www only) covers the landlord's duties; no renter post covered the tenant's first-hour steps, insurance split or T6 route for leaks. Different audience, host and intent; checked titles/slugs/full text for overlap.
- Candidates and scores (editorial, no volume data): water leak in apartment 74 (timely, renter-distinct, safety value); tenant insurance for renters 72 (more insurer competition for the keyword); CO alarm rules for renters 66; documents needed to rent 66; bed bugs renter angle 64 (landlord pest post overlap). Picked water leak for timeliness and easier keyword.
- Research tools and limits: WebSearch only. WebFetch blocked for london.ca and tribunalsontario.ca (DNS refused by session network policy); claims checked through search-result extracts. No GSC, keyword-volume or SERP data; Ahrefs/Similarweb connectors failed to connect. Demand is inferred (seasonal), not measured.
- Sources (checked 2026-12-29 via search extracts): RTA ontario.ca/laws/statute/06r17 s.20 (maintenance), s.26 (emergency entry without notice), s.27 (24h written notice, 8am–8pm), s.34 (tenant liable for undue damage by wilful/negligent conduct), s.30 remedies (abatement, damaged property, out-of-pocket costs); LTB Maintenance and Repairs brochure (don't withhold rent; T6; 12-month look-back generally; pay rent to Board request); LTB Interpretation Guideline 19 (tenant may stay during entry); Health Canada "Flood cleanup: keep in mind indoor air quality" (dry within 48 hours); ESA flood safety (don't enter if water at outlets/baseboard heaters/furnace/panel; wait for utility; don't use submerged equipment; 1-877-372-7233); london.ca water system page (frozen pipes / 24h water emergency 519-661-4739; City responsible in public right-of-way; tell your landlord); FCAC home insurance page; IBC via search (sewer backup / overland flood usually optional; tenant insurance not legally mandatory). Re-used from earlier verified runs: T6 $53/$48; London by-law 519-661-4660; Legal Aid 1-800-668-8258; RHEU 1-888-772-9277; deposits limited to LMR + refundable key deposit (RTA s.106, O. Reg. 516/06 s.17).
- Claims deliberately left out: insurance prices, deductibles, ALE limits; repair timelines; whether a landlord can require tenant insurance (not verified this run); Health Canada flooring-removal rule (applies to flood water, too specific for a clean-water leak).
- Internal links (6): first-apartment-checklist-ontario, can-landlord-evict-tenant-ontario-2026, landlord-wont-fix-repairs-ontario, no-heat-in-apartment-ontario, condensation-on-apartment-windows, moving-out-checklist-ontario-tenant. CTA: /homes (verified route app/residents/homes).
- Backlink ideas (Monday): rows added to Internal linking opportunities (landlord-wont-fix, condensation, no-heat, first-apartment-checklist → this post).
- Word count 2,401 body (2,460 incl. frontmatter/markup); 11 min read; category Renter Guides; featured image MAINTENANCE library URL (photo-1581578731548).
- Checklist: 10/10. Full keyword only in slug/title/H1/first sentence (script-checked: 1 body occurrence); H2 "Why an apartment leak is a big deal" with "A leak in your apartment" leading the text below; first-hour table above the fold; tables, numbered steps, sample message, labelled hypothetical, common mistakes, FAQ; paragraphs ≤3 sentences (script-checked; abbreviations caused false flags only); excerpt 158 chars; title 52 chars with number + audience; 0 em dashes. Read-aloud pass done (fixed a clunky light-switch line, softened "your belongings are covered" to "usually a claim", split four 4-sentence paragraphs).
- Validation: frontmatter matches PostMeta fields; only the new post + this brain changed; no code touched. Review triggers: LTB fee changes, London water emergency number, ESA guidance, RTA amendments.
- Next ideas: tenant insurance for renters (renter angle); CO alarm rules for renters; renting in St. Thomas.

### 2026-12-31 — Do I Need Tenant Insurance in Ontario? A Renter's Checklist
- Mode: publishing (Thursday, America/Toronto). Worked from fresh origin/main (a48afe6).
- Slug: do-i-need-tenant-insurance-ontario · Path: content/blog/do-i-need-tenant-insurance-ontario.md · URL: https://residents.prosperaproperties.co/blog/do-i-need-tenant-insurance-ontario
- Cluster: Costs / rights (insurance) · Geography: Ontario · Audience: all renters (roommates and students sections).
- Primary keyword: do I need tenant insurance (Ontario). Secondary: is tenant insurance mandatory in Ontario; can a landlord require tenant insurance; what does tenant insurance cover; tenant insurance with roommates; does my landlord's insurance cover my belongings; how much tenant insurance do I need; renters insurance vs tenant insurance.
- Intent / gap: decision question ("must I / should I"). Landlord post landlord-insurance-vs-tenant-insurance-ontario (www only) targets landlords and the "vs" comparison; renter posts only mention insurance in passing (first-apartment FAQ is a 2–3 line answer; logged for Monday trim + link). Checked slugs/titles/full text for overlap.
- Candidates and scores (editorial, no volume data): tenant insurance renter angle 74 (repeatedly logged gap; three renter posts reference it without a guide; insurer-heavy SERP but question-form keyword); CO alarm rules for renters 70; bed bugs renter angle 64; renting in St. Thomas 62 (local facts not yet researchable); moving in winter 55.
- Research tools and limits: WebSearch only. WebFetch blocked by network policy for ontario.ca, stepstojustice.ca, canada.ca and ibc.ca; claims checked via search-result extracts. No GSC, keyword-volume or SERP-position data (Ahrefs/Similarweb connectors failed to connect). Demand inferred, not measured.
- Sources (checked 2026-12-31 via search extracts): Ontario guide to the standard lease (ontario.ca/page/guide-ontarios-standard-lease) and Form 2229E: s.11 two options (no requirement / liability insurance at all times), proof on request; s.15 additional terms can't override form or RTA. Steps to Justice "Do I need tenant insurance?" and step 1/2/4 pages: landlord can require liability, not contents; not required if not agreed at start. Settlement.org: law doesn't require it. RTA s.34 (undue damage, wilful/negligent, incl. guests/occupants; reused from 2026-12-29 verification). FCAC home insurance page: ACV vs replacement cost, deductible definition. IBC via search: sewer backup/overland flood typically optional; neither product mandatory. Insurer pages (Desjardins, Economical, Vancity) via search: contents/liability/ALE structure, special-item limits; roommates usually need own policy (multiple insurer sources).
- Claims deliberately left out: any premium price or "average cost"; whether failure to insure is eviction grounds (RTA silent; framed as lease breach + only LTB can order eviction); students' coverage under parents' policy stated only as "varies; ask the insurer".
- Internal links (4 posts + 2 routes): first-apartment-checklist-ontario, water-leak-in-apartment-ontario, splitting-rent-with-roommates, how-much-rent-can-i-afford-ontario; /tools/move-in-budget and /homes (verified routes in app/residents). Shortfall: no more relevant renter posts on insurance.
- Backlink ideas (Monday): rows added to Internal linking opportunities (first-apartment, water-leak, how-much-rent, splitting-rent → this post).
- Word count ~2,120 body; 10 min read; category Renter Guides; featured image CONTRACT/LEASE library URL (photo-1450101499163).
- Checklist: 10/10. Full keyword only in slug/title/H1/first sentence (script-checked: 2 file occurrences = title + first sentence); H2 "Is tenant insurance mandatory in Ontario?" with "Tenant insurance isn't required..." leading the text below; answer table above the fold; tables, numbered steps, question list, labelled hypothetical (arithmetic checked: 1,200−500=700; 500−500=0), common mistakes, FAQ; paragraphs ≤3 sentences (script-checked, 3 split); excerpt 144 chars; title 59 chars with "Renter's Checklist" click reason; 0 em dashes. Read-aloud pass done (reworded the "new rule partway through" line; softened eviction FAQ wording).
- Validation: frontmatter matches PostMeta fields; only the new post + this brain changed; no code touched. Review triggers: standard lease revisions, Steps to Justice page changes.
- Next ideas: CO alarm rules for renters; bed bugs renter angle; renting in St. Thomas (needs local transit/by-law facts).
