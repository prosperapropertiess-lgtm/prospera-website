# Applications API (for Muse / other bots)

Read tenant applications, their AI screening summary and documents, and ask an
applicant for more. The AI summary advises; Ebin makes every leasing decision.

**Base URL:** `https://api.prosperaproperties.co` (use this, not the bare domain —
the bare domain redirects and drops the Authorization header).

**Auth:** `Authorization: Bearer pk_live_...` — the key must have the
`applications` scope. Listing-only keys get 401 here.

Every call is logged in `api_key_activity`.

## GET /api/bot/applications
Newest first. Query params (all optional):
- `status` — e.g. `pending`, `approved`, `rejected`
- `property_id` — one home
- `since` — ISO date, applications created on/after
- `limit` — 1–200, default 50

Returns `{ applications: [{ id, tenant_name, tenant_email, tenant_phone, status, stage,
monthly_rent, monthly_income, income_source, move_in_date, ai_score, ai_verdict,
ai_headline, properties: { address, city, price }, created_at, ... }] }`

## GET /api/bot/applications/:id
The full file: every form answer, `ai_summary` (verdict, score, headline, checks,
questions_to_ask, owner_summary, verified_monthly_income, rent_share_of_income_pct,
id_name_matches, documents), `documents` with `signed_url` (expires in 1 hour —
fetch the application again for fresh links), `viewing_form` (answers from the
earlier viewing request), and `other_applicants` for the same home.

## GET /api/bot/applications/:id/request-info
Past "send us more" requests and their status/answers, plus `requestable_doc_types`.

## POST /api/bot/applications/:id/request-info
Emails the applicant a private link to send documents/answers. When they reply,
the AI re-reads the whole file and Ebin is emailed. Ebin also gets a copy of every
request the bot sends. A new request replaces any open one.

```json
{
  "doc_types": ["paystub", "bank_statement"],
  "questions": ["When does your current lease end?"],
  "note": "Optional short note shown in the email."
}
```
`doc_types`: `id`, `paystub`, `employment_letter`, `bank_statement`,
`credit_report`, `notice_of_assessment`, `income_proof`. Max 8 questions.
Need at least one doc type or question.

## Rules for the bot
- Never tell an applicant they're approved or rejected. That's Ebin.
- Never ask about or weigh age, family status, children, religion, origin,
  disability, receipt of public assistance, or any other Ontario Human Rights
  Code ground. ODSP/OW/CPP/child support count as income.
- Don't copy document links or ID/bank details anywhere outside this workflow.
