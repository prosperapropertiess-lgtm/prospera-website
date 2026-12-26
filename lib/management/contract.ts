import { createHash } from "node:crypto";
import { EARLY_EXIT, STATEMENT_VERSION, TEMPLATE_VERSION, propertyLabel, termText, type PropertyLine, type SignerLine, type Terms } from "./terms";

// The management agreement text, word for word from Prospera_Management_Agreement_Draft.md
// (draft 0.1, December 26, 2026), contract body only. Preparation notes, the change table and the
// "insert exactly one rule" instructions are not part of what an owner signs, so they are not here.
// {{fields}} are filled from the frozen terms; rendering refuses to finish if any are left.

const BODY = `### Your agreement at a glance

This is a contract between the owner named below and the manager named below. In this contract, **you** means the owner. **We** and **us** mean the manager.

| Item | Your terms |
| --- | --- |
| Owner's full legal name or company name | {{owner_legal_names}} |
| Owner's mailing address | {{owner_mailing_address}} |
| Owner's email for written notices | {{owner_notice_email}} |
| Other owners and people who must sign | {{required_owner_signers_and_roles}} |
| Manager's full legal name | {{manager_legal_name}}, doing business as Prospera Properties |
| Manager's business address | {{manager_business_address}} |
| Manager's email for written notices | {{manager_notice_email}} |
| Properties and units we will manage | {{property_and_unit_schedule}} |
| Management start date | {{planned_management_start_date}} |
| First term | {{initial_term_months}} months from the agreed management start date |
| Notice to end the agreement | {{termination_notice_days}} calendar days in writing, subject to section 2 |
| Monthly management fee | {{management_fee_percent}} of gross rent collected, as defined in section 6 |
| Tax on our fees | {{tax_treatment}} |
| Repair limit without asking you first | {{repair_approval_limit_cad}} CAD for each repair issue, including tax |
| Money kept for repairs and bills | {{reserve_amount_cad}} CAD; $0 means no set reserve |
| Usual rent payout date | By day {{monthly_payout_day}} of each month, for money that has cleared |
| Late rent payout | Within {{late_rent_payout_business_days}} business days after the money clears |
| Monthly statement date | {{monthly_statement_deadline}} |
| Money-handling arrangement | {{money_handling}} |
| Inspection schedule | {{inspection_schedule}} |
| Urgent repair contact | {{emergency_contact}} |
| Other agreed services and fees | {{extra_fees}} |

All amounts are in Canadian dollars. If more than one property is listed, the schedule must show any terms that differ by property. Each owner signs for the property or company shown beside their name.

### 1. You hire us to manage your property

You hire us to manage only the properties and units listed above. We agree to do the work in this contract with reasonable care and skill.

You confirm that you own the property or have the right to sign for its owner. If you sign for a company or another person, you must tell us your role and give us proof of your authority when asked.

After this contract is fully signed, we start gathering the records and arranging the handover. Management starts on the start date shown above. If that date needs to change, we will agree the new date with you in writing. Until management starts, you or your current manager remain in charge of daily management. We remain responsible for any onboarding work we agree to do before then.

Adding another property needs a written agreement signed by the people who have authority for that property and by us.

### 2. How long this lasts

The first term lasts for the number of months shown above. It starts on the day management starts. After that, this contract carries on from month to month until it ends.

{{early_exit_rule}}

We may end sooner by a written agreement with you. Either side keeps any right to end the contract for a serious breach under the law. We will not carry out an unlawful instruction.

There is no early-exit charge unless the fee schedule clearly states one. Ending our contract does not end a tenant's lease.

### 3. What we take off your plate

From the management start date, we run the day-to-day of your property. Here is what that means for you:

- **Your tenants deal with us, not you.** Questions, complaints, repair requests and after-hours calls all come to us. We answer them. You don't have to talk to your tenants unless you want to.
- **We collect the rent.** We track every payment, follow up when rent is late, and send you your money with a statement each month, on the dates shown above.
- **We handle repairs.** We find the tradesperson, book the work, check it was done, and pay it from your rent. You only hear from us first when a job costs more than your repair limit.
- **We take emergency calls.** Urgent repairs are handled as set out in section 5, using the urgent repair contact shown above. A burst pipe at night is our call to deal with, not yours.
- **We inspect the property.** We visit on the inspection schedule shown above, give tenants proper notice, and send you what we found.
- **We keep the records.** Rent, costs, leases and paperwork for each property, kept in one place and shared with you.
- **We follow the rules.** We handle tenant notices, deposits and rent rules the way Ontario law requires.
- **We tell you what matters.** If there is unpaid rent, a serious repair, a legal deadline or another big problem we learn about, we tell you promptly.

You stay in charge of the big decisions. We ask you first before approving a new tenant, before signing a lease for you, before a repair over your limit (except urgent work under section 5), and before starting a legal case.

If leasing is included in your service schedule, we may advertise the property and arrange new leases. We must get your written approval of the tenant and the main lease terms before signing for you. The first fixed term of a lease we sign for you must not be longer than 12 months unless you approve a longer term in writing. We will use the lease form required by law.

Any separate tenant-placement job must be clearly listed and priced. We will not charge the same placement fee twice under two contracts.

### 4. What we may do for you

You let us speak with tenants and service providers about the agreed work. You let us collect rent, arrange lawful notices and hire suitable service providers within the limits of this contract.

We may collect and hold only deposits allowed by law. A last month's rent deposit is not money for damage repairs or our fees. We must track it separately and use it only as the law allows.

We may help organize records for a tenancy case. We must get your approval before starting a case or hiring a legal professional, unless we have a separate written instruction from you. Legal advice, applications and representation must be handled by a person who is allowed to do that work. Only the lawful enforcement process may remove a tenant.

This contract does not let us sell or mortgage your property, borrow in your name, sign a personal guarantee for you, or settle a legal claim without your separate written approval. It is not a general power of attorney.

### 5. Repairs and urgent work

We may approve one repair issue up to the repair limit shown above. The limit includes labour, parts and tax. We must not split one job into smaller bills to avoid the limit.

For work above the limit, we must ask you first and keep your written approval.

If waiting could put a person at risk, cause serious property damage or leave a legally required essential service out of use, we may arrange the reasonable work needed right away. We will try to reach you first when it is safe to wait. We will tell you as soon as we can and give you a record of the work and cost.

You pay the approved and reasonable urgent repair costs. Large upgrades, building projects and work outside our service plan need a separate written scope and price. Our visits and photos do not replace work that must be done by a qualified inspector, engineer or tradesperson.

### 6. Our fees

Our monthly fee is the rate shown above multiplied by the gross rent collected for the managed units during the service period.

Gross rent collected means rent actually received before costs are taken off. It does not include money you send for repairs, refundable deposits not yet used as rent, deposit interest, tax refunds, insurance payouts or other non-rent money. Rent paid ahead is counted once, when it applies to a rent period we manage. The same rent must not be charged twice.

{{owner_direct_rent_fee}}

{{old_arrears_fee}}

We may deduct the fees and approved costs that are due from money available for that purpose. We will list them on your statement. We will not take them from a tenant deposit that must be held for another purpose.

You also pay the other fees listed in the schedule and any tax we are required to charge. An extra fee must have a clear amount or method of calculation. An empty fee field does not give us permission to charge one.

We must get your written approval for advertising costs, repair markups, referral charges and other extra costs that are not already agreed in the schedule. We must tell you about any financial interest we have in a recommended service provider.

### 7. Your money and reports

We will use the money-handling arrangement shown above. If we hold money for you, we will keep it apart from our own operating money and keep a separate record for each property. We will follow the rules that apply to that money.

For money available to pay out, we apply agreed management fees first, then approved expenses, then the agreed reserve. We send you the balance. This order does not let us use restricted tenant deposits.

We send cleared money by the payout date shown above. Money received late is sent within the late-rent period shown above. If a payment is reversed or does not clear, we will tell you and correct the account. We do not have to advance our own money for rent or bills.

If the reserve runs low, we will show you what is needed and why. You agree to provide the funds needed for approved work. We will discuss any work that cannot go ahead because funds are missing, subject to duties that the law does not let us avoid.

The monthly statement will show rent received, unpaid rent, our fees, other costs, reserves and the amount paid to you. Tell us if you spot an error. We will review it and correct any mistake.

You must give us correct payout details through the secure method we provide. A change to those details must be checked before it is used.

### 8. What you must give us

You agree to give us the records and access needed for our work. These include leases, rent records, deposit records, tenant contacts, keys, known repair issues and open notices or disputes.

Tell us about promises made to tenants, service contracts, unpaid bills, unsafe conditions and legal deadlines. Tell us when any of this changes. Do not leave out a known problem because there is no document for it.

You keep suitable landlord insurance in force and give us proof when asked. You remain responsible for property costs such as taxes, insurance and mortgages unless the service schedule expressly says we will pay a listed bill from your funds.

You must give us an emergency contact and respond to decisions that need your approval. You remain responsible for your duties as owner that the law does not allow you to transfer.

### 9. Care and limits

We must use reasonable care in the work we agree to do. Hiring a contractor does not excuse our own failure to use reasonable care in selecting or managing that contractor.

We cannot promise that rent will always be paid, that a property will always be rented, or that every repair or case will have a certain result. These limits do not remove responsibility for our own breach of this contract or for a duty the law places on us.

We will follow the laws that apply to our work, including Ontario rental housing and human rights rules. You must not ask us to carry out an unlawful act.

### 10. Your files and personal information

You may send us property files through your private upload area. You must have the right to share them. Send only information needed for managing the property. Do not send passwords or unrelated personal records.

We may use approved storage and software services to read, sort and store those files for our work. This can include tools that use AI. We will check important results before relying on them. Our providers must not be allowed to use these files to train general AI models.

Our privacy notice explains the providers, purposes, access and storage arrangements. You can ask for a person to help with your records. Your signature does not give us permission to ignore a tenant's privacy rights.

We limit access to people who need the information for their work. We keep records for the time needed for the service and our legal duties, then deal with them under our record policy. You can ask for access to your records and corrections. We will respond as the law requires.

### 11. Updates and written notices

We will send service updates and contract notices to the email addresses shown above. Tell us in writing if an address changes.

A notice under this contract takes effect when it is received. If an email is rejected, the sender must use another agreed written method. A message being sent does not by itself prove it was received.

These rules are for notices between you and us. They do not change the legal rules for notices to tenants, courts or the Landlord and Tenant Board.

### 12. When our work ends

We will work with you or your next manager on an orderly handover. We will provide the property records, keys and details needed to continue management, subject to privacy and legal duties.

We will send a final statement and the money due to you within {{final_account_business_days}} business days after our work ends. We may keep only money reasonably needed for unpaid, agreed costs that we identify to you, or money that the law requires us to hold. We will account for it and send the remaining balance when those items are settled.

We will identify any tenant deposits and arrange their lawful transfer. You still owe fees earned and approved costs due before the end date. We will not hold back essential property records merely to pressure you over a disputed fee.

### 13. If we disagree

First, we will try to resolve the issue by talking or writing to each other. Either side may ask for mediation. If we both agree to use a mediator, we share that cost equally unless we agree otherwise.

Either side may ask an Ontario court with authority over the dispute for a decision. We use arbitration only if we both later agree to it in writing. This clause does not stop urgent relief or change a legal filing deadline.

Ontario law and applicable federal Canadian law govern this contract.

### 14. The full agreement

This contract and the schedules listed in it are our full agreement about this management service. A change needs both sides' written agreement and signatures. An AI summary, a file upload or a change to a website does not change the signed terms.

If one part cannot be enforced, the rest still applies where the law allows. Nothing here removes a right or duty that the law says cannot be removed.

### 15. Signing this agreement

Each signer must have a chance to read, download and correct this agreement before signing. Each side agrees to electronic signing and copies. A paper-signing option is available on request.

For an owner using the online signing control:

> I am [signer's full legal name]. I am signing as [signer's role] for [owner's legal name]. I have had a chance to read and save this agreement and its schedules. I agree to its terms. When I finish **Slide to sign**, I sign this agreement using my typed name. I mean to be legally bound by it.

The accessible **Sign agreement** button has the same effect. It uses the same statement and the same signing record.

{{signature_table}}

This contract is made when the last required signature is recorded on the same version. The daily management start date is set under section 1. Each side gets the signed contract and its signing record.

**Agreement ID:** {{agreement_id}}
**Version:** {{agreement_version}}
**Schedules included:** {{included_schedule_list}}`;

const cell = (s: string) => s.replace(/\|/g, "/").replace(/\s*\n\s*/g, "; ");

export interface RenderInput {
  terms: Terms;
  properties: PropertyLine[];
  signers: SignerLine[];
  agreementId: string;
  version: number;
}

export function propertySchedule(props: PropertyLine[]): string {
  return props.map((p) => {
    const bits = [p.type?.trim(), p.occupancy === "occupied" ? "occupied" : p.occupancy === "vacant" ? "vacant" : null].filter(Boolean);
    return `${propertyLabel(p)}${bits.length ? ` (${bits.join(", ")})` : ""}`;
  }).join("\n");
}

/** Render the frozen contract. Throws if a field is missing, so a half-filled contract can't be issued. */
export function renderContract({ terms, properties, signers, agreementId, version }: RenderInput): string {
  const owners = signers.filter((s) => s.kind === "owner");
  const manager = signers.find((s) => s.kind === "manager");
  const extraOwners = owners.slice(1);
  const values: Record<string, string> = {
    required_owner_signers_and_roles: owners.length > 1 || owners[0]?.represents !== terms.owner_legal_names
      ? owners.map((s) => `${s.name} (${s.role_label} for ${s.represents})`).join("; ")
      : "None. The owner named above signs alone.",
    property_and_unit_schedule: cell(propertySchedule(properties)),
    agreement_id: agreementId,
    agreement_version: String(version),
    included_schedule_list: "Your agreement at a glance (property and unit schedule, fees and service terms)",
    early_exit_rule: EARLY_EXIT.find((o) => o.value === terms.early_exit_rule)?.text ?? "",
    signature_table: [
      "| Signer | Role | Name and signature record | Date and time |",
      "| --- | --- | --- | --- |",
      ...[...owners.slice(0, 1), ...extraOwners].map((s) => `| ${cell(s.name)} | ${cell(s.role_label)} for ${cell(s.represents)} | {{sig:${s.email}}} | {{sigat:${s.email}}} |`),
      manager ? `| ${cell(manager.name)} | Authorized representative of ${cell(terms.manager_legal_name ?? "")} | {{sig:${manager.email}}} | {{sigat:${manager.email}}} |` : "",
    ].filter(Boolean).join("\n"),
  };
  const out = BODY.replace(/\{\{([a-z_]+)\}\}/g, (_, key: string) => {
    if (key in values) return values[key];
    const v = termText(terms, key);
    if (v == null) throw new Error(`Missing term: ${key}`);
    return cell(v);
  });
  if (/\{\{(?!sig)/.test(out)) throw new Error("Unfilled field left in contract");
  return out;
}

export interface SignatureMark { email: string; record: string | null; at: string | null }

/** Fill the signature table with what has actually been recorded. Unsigned rows say so. */
export function withSignatures(body: string, marks: SignatureMark[]): string {
  const by = new Map(marks.map((m) => [m.email.toLowerCase(), m]));
  return body
    .replace(/\{\{sig:([^}]+)\}\}/g, (_, e: string) => by.get(e.toLowerCase())?.record ?? "Not signed yet")
    .replace(/\{\{sigat:([^}]+)\}\}/g, (_, e: string) => by.get(e.toLowerCase())?.at ?? "—");
}

/** The content digest every signature is bound to. Same inputs, same digest. */
export function contentDigest(body: string, terms: Terms, properties: PropertyLine[], signers: SignerLine[]): string {
  const canonical = JSON.stringify({
    template: TEMPLATE_VERSION,
    body,
    terms: Object.keys(terms).sort().reduce<Record<string, string>>((a, k) => { a[k] = terms[k]; return a; }, {}),
    properties: properties.map((p) => [p.key, p.address, p.unit ?? "", p.city, p.type ?? "", p.occupancy ?? ""]),
    signers: signers.map((s) => [s.kind, s.name, s.email.toLowerCase(), s.role_label, s.represents]),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** The exact words shown above the slide control and stored with each signature. */
export function signingStatement(name: string, role: string, ownerName: string): string {
  return `I am ${name}. I am signing as ${role} for ${ownerName}. I have had a chance to read and save this agreement and its schedules. I agree to its terms. When I finish Slide to sign, I sign this agreement using my typed name. I mean to be legally bound by it.`;
}

export { TEMPLATE_VERSION, STATEMENT_VERSION };
