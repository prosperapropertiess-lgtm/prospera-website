"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import SignaturePad from "@/components/ui/SignaturePad";
import RapidCamera, { type CameraTarget } from "@/components/admin/RapidCamera";
import MoveInTenants, { type Candidate, type TenantRow } from "@/components/admin/MoveInTenants";

const BG = "#F7F5F2";
const SURFACE = "#FFFFFF";
const BORDER = "#D8D2C8";
const TEXT = "#222222";
const TEXT_SEC = "#666666";
const TEXT_MUT = "#999999";
const ACCENT = "#8B2030";
const NAVY = "#1F2F3A";
const GREEN = "#2D7A4F";
const AMBER = "#B45309";

type Condition = "good" | "existing_damage" | "needs_attention" | "not_inspected" | "not_applicable";
const CONDITIONS: { value: Condition; label: string; color: string }[] = [
  { value: "good", label: "Good", color: GREEN },
  { value: "existing_damage", label: "Existing Damage", color: ACCENT },
  { value: "needs_attention", label: "Needs Attention", color: AMBER },
  { value: "not_applicable", label: "N/A", color: TEXT_MUT },
];

// Rooms and items follow Prospera's own Property Survey checklist
// (05_Templates/24 Property Survey Chklst), in the order you walk it.
// Adding a section drops its whole checklist in; "Mark the rest Good"
// handles everything that's fine.
const BEDROOM_ITEMS = ["Floors", "Walls", "Ceiling", "Lights/Fans", "Doors", "Windows", "Window coverings", "Screens", "Closets"];
const BATHROOM_ITEMS = ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens/Curtain", "Sinks/Faucets", "Caulking", "Tub/Shower", "Toilet", "Countertops/Cabinets"];
const LANDSCAPE_ITEMS = ["Trees/Shrubs", "Grass", "Ground Cover/Bark/Rock", "Watering system"];

const ROOM_TEMPLATES: { name: string; items: string[] }[] = [
  { name: "General Exterior", items: ["Paint", "Dry rot", "Roof", "Gutters"] },
  { name: "General Interior", items: ["Paint", "Flooring"] },
  { name: "Outside Areas", items: ["Front porch", "Front yard", "Side yards", "Back yard", "Decks", "Driveway"] },
  { name: "Landscape, Front", items: LANDSCAPE_ITEMS },
  { name: "Landscape, Back", items: LANDSCAPE_ITEMS },
  { name: "Pool / Spa", items: ["Pool", "Spa", "Waterfall"] },
  { name: "Entry", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors/Closets", "Windows/Screens"] },
  { name: "Living Room", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings", "Fireplace"] },
  { name: "Family Room", items: ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings", "Fireplace"] },
  { name: "Dining Room", items: ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens", "Window coverings"] },
  { name: "Hallway", items: ["Floors", "Walls/Ceiling", "Lights", "Doors", "Hardware", "Windows"] },
  { name: "Kitchen", items: ["Floors", "Walls/Ceilings", "Lights/Fans", "Doors", "Windows/Screens/Drape", "Sink/Faucets", "Dishwasher", "Garbage Disposal", "Stove/Oven/Microwave", "Refrigerator", "Countertops", "Cabinets"] },
  { name: "Master Bedroom", items: ["Floors", "Walls", "Ceiling", "Lights/Fans", "Doors", "Windows", "Window coverings", "Screens", "Fireplace", "Closets"] },
  { name: "Bedroom 1", items: BEDROOM_ITEMS },
  { name: "Bedroom 2", items: BEDROOM_ITEMS },
  { name: "Bedroom 3", items: BEDROOM_ITEMS },
  { name: "Bedroom 4", items: BEDROOM_ITEMS },
  { name: "Bedroom 5", items: BEDROOM_ITEMS },
  { name: "Master Bathroom", items: BATHROOM_ITEMS },
  { name: "Bathroom 2", items: BATHROOM_ITEMS },
  { name: "Bathroom 3", items: BATHROOM_ITEMS },
  { name: "Garage", items: ["Walls", "Floor", "Laundry area", "Door to house", "Door to front of garage", "Side garage door to outside"] },
  { name: "Laundry / Utility", items: ["Washer", "Dryer", "Sink/Faucets", "Walls/Ceilings", "Floor", "Lights/Fans", "Doors", "Windows/Screens/Curtain"] },
  { name: "General Systems", items: ["Electrical", "Plumbing", "Water Heater", "Heating", "Air-conditioning"] },
  { name: "Life Safety & Code", items: ["Smoke alarms", "Carbon monoxide detectors", "Fire extinguisher", "Bedroom egress windows", "Stair handrails", "Balcony / deck guardrails", "GFCI outlets", "Stair / hallway lighting", "Emergency exit paths clear"] },
  { name: "Moisture & Mold", items: ["Visible mold", "Musty odors", "Bathroom exhaust fan working", "Kitchen hood vent exhausts outside", "Foundation cracks / water staining", "Sump pump", "Signs of past flooding"] },
  { name: "Pest / Infestation", items: ["Rodent activity (droppings, nests)", "Insect activity (roaches, ants, bed bugs)", "Damaged screens / gaps at doors", "Sealed entry points"] },
  { name: "Lease Compliance", items: ["Unauthorized occupants", "Unauthorized pets", "Smoking / vaping evidence", "Cannabis growing", "Hoarding / excessive clutter"] },
  { name: "Mechanical & Emergency", items: ["Main water shutoff labeled & accessible", "Electrical panel labeled", "Furnace filter condition", "Hot water tank age & TPR valve", "Gas shutoff location", "Dryer vent clear (fire risk)"] },
];

// Every section not added yet, in walk order. All of them are offered
// (not just the next few) so a home with no pool or garage never gets stuck
// waiting on a section it doesn't have.
function remainingRooms(existing: { name: string }[]): string[] {
  const names = new Set(existing.map((r) => r.name.trim().toLowerCase()));
  return ROOM_TEMPLATES.map((t) => t.name).filter((n) => !names.has(n.toLowerCase()));
}

// The next section after the one you're in, skipping ones already added.
function nextRoomAfter(current: string, existing: { name: string }[]): string | null {
  const remaining = new Set(remainingRooms(existing));
  const idx = ROOM_TEMPLATES.findIndex((t) => t.name.toLowerCase() === current.trim().toLowerCase());
  for (let i = idx + 1; i < ROOM_TEMPLATES.length; i++) if (remaining.has(ROOM_TEMPLATES[i].name)) return ROOM_TEMPLATES[i].name;
  return remainingRooms(existing)[0] ?? null;
}

const DEFAULT_ITEMS = ["Floors", "Walls/Ceiling", "Lights/Fans", "Doors", "Windows/Screens"];
function suggestedItems(roomName: string): string[] {
  const n = roomName.trim().toLowerCase();
  const exact = ROOM_TEMPLATES.find((t) => t.name.toLowerCase() === n);
  if (exact) return exact.items;
  if (n.includes("bedroom")) return BEDROOM_ITEMS;
  if (n.includes("bath")) return BATHROOM_ITEMS;
  return DEFAULT_ITEMS;
}

// Burns a visible timestamp (and what it's a photo of) onto the image
// itself before upload — not just EXIF, which is invisible unless someone
// goes looking for it and gets stripped by a lot of sharing/export paths.
// Also downsizes to a sane max width, since full phone-camera resolution
// was the real driver of storage cost, not photo count.
async function stampAndResizePhoto(source: Blob | HTMLVideoElement, label: string): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const MAX_W = 1600;
  const scale = Math.min(1, MAX_W / bitmap.width);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);

  const stamp = `${label} — ${new Date().toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })}`;
  const barHeight = Math.max(26, Math.round(h * 0.045));
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, h - barHeight, w, barHeight);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `${Math.round(barHeight * 0.5)}px sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillText(stamp, 10, h - barHeight / 2);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.85));
}

interface Photo { url: string; path: string }
interface Item { id: string; room_id: string; label: string; condition: Condition; notes: string | null; repair_needed: boolean; photos: Photo[] }
interface Room { id: string; session_id: string; name: string; sort_order: number; photos?: Photo[]; items: Item[] }
interface Appliance { id: string; session_id: string; name: string; location: string | null; cosmetic_condition: Condition; test_status: "working" | "issue" | "not_tested"; brand: string | null; model: string | null; serial_number: string | null; photos: Photo[] }
interface KeyRow { id: string; session_id: string; item_name: string; quantity: number }
interface WelcomeGuide {
  property_id: string; garbage_instructions: string | null; parking_details: string | null; mailbox_details: string | null;
  utility_info: string | null; appliance_instructions: string | null; maintenance_contact: string | null;
  emergency_contact: string | null; other_notes: string | null; internal_notes: string | null;
}
interface Signature { id: string; report_version: number; signer_name: string; signer_role: "tenant" | "inspector"; signed_at: string }
interface Doc { id: string; doc_type: string; report_version: number; file_url: string }
interface Session {
  id: string; campaign_id: string; property_id: string | null; application_id: string | null;
  inspector_name: string | null; move_in_date: string | null; status: "draft" | "awaiting_signatures" | "completed";
  report_version: number; meter_readings: { utility: string; reading: string }[];
  owner_token?: string; tenant_token?: string; comments_close_at?: string | null;
}
interface State {
  campaign: { id: string; owner_name: string | null; owner_email: string | null; property: { id: string; title: string | null; address: string | null; city: string | null; name: string | null } };
  session: Session;
  application: { id: string; legal_name: string | null; email: string | null; phone: string | null } | null;
  rooms: Room[];
  appliances: Appliance[];
  keys: KeyRow[];
  welcomeGuide: WelcomeGuide | null;
  signatures: Signature[];
  documents: Doc[];
}

type Step = "start" | "rooms" | "appliances" | "guide" | "review" | "done";
const STEPS: { id: Step; label: string }[] = [
  { id: "start", label: "Start" },
  { id: "rooms", label: "Rooms" },
  { id: "appliances", label: "Appliances & Keys" },
  { id: "guide", label: "Welcome Guide" },
  { id: "review", label: "Review & Sign" },
];

const inputStyle: React.CSSProperties = { fontSize: 17, padding: "14px 16px", borderRadius: 10, border: `1px solid ${BORDER}`, backgroundColor: BG, color: TEXT, fontFamily: "inherit" };
const bigButton = (bg: string, color = "#FFFFFF"): React.CSSProperties => ({ backgroundColor: bg, color, fontSize: 18, fontWeight: 700, padding: "20px 28px", borderRadius: 14, border: "none", cursor: "pointer" });

// ── Background photo uploads ─────────────────────────────────────────────
// Shots from the rapid camera go into this queue so the shutter never waits
// on the network. One upload at a time, retried with backoff (basements have
// bad signal); anything that still fails stays listed with a Retry button.
type UploadJob = { key: string; targetType: CameraTarget["type"]; targetId: string; blob: Blob; attempts: number; status: "pending" | "failed" };

function useUploadQueue(campaignId: string, onUploaded: (targetType: CameraTarget["type"], targetId: string, photos: Photo[]) => void) {
  const jobs = useRef<UploadJob[]>([]);
  const running = useRef(false);
  const [, rerender] = useState(0);
  const bump = () => rerender((n) => n + 1);
  const onUploadedRef = useRef(onUploaded);
  useEffect(() => { onUploadedRef.current = onUploaded; }, [onUploaded]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    for (;;) {
      const job = jobs.current.find((j) => j.status === "pending");
      if (!job) break;
      const fd = new FormData();
      fd.append("photo", job.blob, "photo.jpg");
      fd.append("targetType", job.targetType);
      fd.append("targetId", job.targetId);
      let ok = false;
      try {
        const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/photos`, { method: "POST", body: fd });
        if (res.ok) {
          const { photos } = await res.json();
          onUploadedRef.current(job.targetType, job.targetId, photos);
          ok = true;
        }
      } catch { /* network — retried below */ }
      if (ok) {
        jobs.current = jobs.current.filter((j) => j !== job);
      } else {
        job.attempts++;
        if (job.attempts >= 4) job.status = "failed";
        else await new Promise((r) => setTimeout(r, 1000 * 2 ** job.attempts));
      }
      bump();
    }
    running.current = false;
  }, [campaignId]);

  const enqueue = useCallback((targetType: CameraTarget["type"], targetId: string, blob: Blob) => {
    jobs.current.push({ key: `${Date.now()}-${Math.random()}`, targetType, targetId, blob, attempts: 0, status: "pending" });
    bump();
    run();
  }, [run]);

  const retryFailed = useCallback(() => {
    for (const j of jobs.current) if (j.status === "failed") { j.status = "pending"; j.attempts = 0; }
    bump();
    run();
  }, [run]);

  const pending = jobs.current.filter((j) => j.status === "pending").length;
  const failed = jobs.current.filter((j) => j.status === "failed").length;

  // Leaving the page with photos still in the queue would lose them.
  useEffect(() => {
    if (pending + failed === 0) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending, failed]);

  return { enqueue, retryFailed, pending, failed };
}

export default function MoveInCoordinatorPage() {
  const { id: campaignId } = useParams<{ id: string }>();
  const router = useRouter();
  const [state, setState] = useState<State | null>(null);
  const [step, setStep] = useState<Step>("start");
  const [saveTag, setSaveTag] = useState<"idle" | "saving" | "saved">("idle");

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in`);
    if (res.ok) setState(await res.json());
  }, [campaignId]);

  useEffect(() => { load(); }, [load]);

  const onUploaded = useCallback((targetType: CameraTarget["type"], targetId: string, photos: Photo[]) => {
    setState((prev) => {
      if (!prev) return prev;
      if (targetType === "room") return { ...prev, rooms: prev.rooms.map((r) => r.id === targetId ? { ...r, photos } : r) };
      if (targetType === "appliance") return { ...prev, appliances: prev.appliances.map((a) => a.id === targetId ? { ...a, photos } : a) };
      return { ...prev, rooms: prev.rooms.map((r) => ({ ...r, items: r.items.map((it) => it.id === targetId ? { ...it, photos } : it) })) };
    });
  }, []);
  const uploads = useUploadQueue(campaignId, onUploaded);

  const flash = () => {
    setSaveTag("saving");
    setTimeout(() => setSaveTag("saved"), 350);
    setTimeout(() => setSaveTag("idle"), 1800);
  };

  // Narrows setState to non-null State for the step components below —
  // they're only ever rendered once `state` is confirmed non-null, but
  // TypeScript can't see that through the setter's own type on its own.
  const updateState = useCallback((updater: State | ((prev: State) => State)) => {
    setState((prev) => {
      if (!prev) return prev;
      return typeof updater === "function" ? (updater as (p: State) => State)(prev) : updater;
    });
  }, []);

  if (!state) {
    return <div style={{ minHeight: "100vh", backgroundColor: BG, display: "flex", alignItems: "center", justifyContent: "center", color: TEXT_MUT }}>Loading…</div>;
  }

  const { campaign, session } = state;
  const address = campaign.property?.address || campaign.property?.title || campaign.property?.name || "Property";
  const stepIdx = STEPS.findIndex((s) => s.id === step);

  async function deleteDraft() {
    const sent = session.status !== "draft";
    if (!confirm(`Delete this move-in for ${address}? Its rooms, notes and photos go too${sent ? ", and the report links already sent to the tenant and owner stop working" : ""}. This can't be undone.`)) return;
    const res = await fetch(`/api/admin/move-in-coordinator?id=${session.id}`, { method: "DELETE" });
    if (res.ok) router.push("/admin/move-in-coordinator");
    else alert((await res.json().catch(() => ({}))).error || "Couldn't delete it. Try again.");
  }

  return (
    <div style={{ backgroundColor: BG, minHeight: "100vh", fontFamily: "var(--font-dm-sans, sans-serif)" }}>
      <style>{`
        .mic-roomlist { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; margin-bottom: 10px; }
        .mic-addlist { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 20px; }
        @media (min-width: 900px) {
          /* Tablet: rooms on the left, the checklist on the right */
          .mic-rooms { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 24px; align-items: start; }
          .mic-side { position: sticky; top: 200px; max-height: calc(100vh - 220px); overflow-y: auto; padding-right: 4px; }
          .mic-roomlist { flex-direction: column; overflow: visible; }
          .mic-roomlist > button { text-align: left; white-space: normal !important; }
          .mic-addlist { flex-direction: column; align-items: stretch; }
          .mic-addlist > button { text-align: left; }
          .mic-items { display: grid; grid-template-columns: 1fr 1fr; column-gap: 32px; }
          .mic-full { grid-column: 1 / -1; }
        }
      `}</style>
      {/* Header — sticky, always-reachable progress + save state */}
      <div style={{ position: "sticky", top: 0, zIndex: 10, backgroundColor: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "14px 24px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <Link href={`/admin/move-in-coordinator`} style={{ color: TEXT_MUT, fontSize: 16, textDecoration: "none" }}>← Back to move-ins</Link>
              {session.status !== "completed" && (
                <button onClick={deleteDraft} style={{ background: "none", border: "none", color: TEXT_MUT, fontSize: 15, textDecoration: "underline", cursor: "pointer", padding: "8px 0", fontFamily: "inherit" }}>{session.status === "draft" ? "Delete draft" : "Delete move-in"}</button>
              )}
            </span>
            <span style={{ fontSize: 15, color: saveTag === "idle" ? "transparent" : GREEN, fontWeight: 600 }}>
              {saveTag === "saving" ? "Saving…" : saveTag === "saved" ? "✓ Saved" : ""}
            </span>
            {(uploads.pending > 0 || uploads.failed > 0) && (
              <span style={{ fontSize: 15, fontWeight: 700, color: uploads.failed ? ACCENT : TEXT_SEC }}>
                {uploads.pending > 0 ? `Uploading ${uploads.pending} photo${uploads.pending === 1 ? "" : "s"}…` : ""}
                {uploads.failed > 0 && (
                  <button onClick={uploads.retryFailed} style={{ marginLeft: 8, background: "none", border: `1px solid ${ACCENT}`, color: ACCENT, borderRadius: 6, padding: "4px 8px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                    {uploads.failed} failed · Retry
                  </button>
                )}
              </span>
            )}
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: TEXT, margin: "0 0 12px" }}>{address}</h1>
          {step !== "done" && (
            <div style={{ display: "flex", gap: 6 }}>
              {STEPS.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setStep(s.id)}
                  style={{
                    flex: 1, padding: "16px 8px", borderRadius: 10, border: "none", cursor: "pointer",
                    backgroundColor: i === stepIdx ? NAVY : i < stepIdx ? "#E5EDE8" : "#F0EEEB",
                    color: i === stepIdx ? "#FFFFFF" : i < stepIdx ? GREEN : TEXT_MUT,
                    fontSize: 15, fontWeight: 700, textAlign: "center",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth: 1240, margin: "0 auto", padding: "24px" }}>
        {step === "start" && <OwnerSection campaignId={campaignId} onChanged={(name, email) => { setState({ ...state, campaign: { ...state.campaign, owner_name: name, owner_email: email } }); flash(); }} />}
        {step === "start" && <TenantSection state={state} onChanged={(session, tenants) => { setState({ ...state, session, application: state.application ? { ...state.application, legal_name: tenants[0]?.name ?? null, email: tenants[0]?.email || null } : { id: session.application_id ?? "", legal_name: tenants[0]?.name ?? null, email: tenants[0]?.email || null, phone: null } }); flash(); }} />}
        {step === "start" && <StartStep state={state} onSaved={(s) => { setState({ ...state, session: s }); flash(); }} onNext={() => setStep("rooms")} />}
        {step === "rooms" && <RoomsStep campaignId={campaignId} state={state} setState={updateState} onSaved={flash} onNext={() => setStep("appliances")} uploads={uploads} />}
        {step === "appliances" && <AppliancesStep campaignId={campaignId} state={state} setState={updateState} onSaved={flash} onNext={() => setStep("guide")} />}
        {step === "guide" && <GuideStep campaignId={campaignId} state={state} setState={updateState} onSaved={flash} onNext={() => setStep("review")} />}
        {step === "review" && <ReviewStep campaignId={campaignId} state={state} setState={updateState} onFinished={() => setStep("done")} />}
        {step === "done" && <DoneStep state={state} campaignId={campaignId} />}
      </div>
    </div>
  );
}

// ── Owner ────────────────────────────────────────────────────────────────
type OwnerInfo = { name: string; email: string; phone: string };
function OwnerSection({ campaignId, onChanged }: { campaignId: string; onChanged: (name: string | null, email: string | null) => void }) {
  const [owner, setOwner] = useState<OwnerInfo | null>(null);
  const [draft, setDraft] = useState<OwnerInfo>({ name: "", email: "", phone: "" });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/admin/move-in-coordinator/owner?campaignId=${campaignId}`).then((r) => r.json())
      .then((d) => setOwner({ name: d.name ?? "", email: d.email ?? "", phone: d.phone ?? "" }))
      .catch(() => setOwner({ name: "", email: "", phone: "" }));
  }, [campaignId]);

  async function save() {
    setError("");
    if (draft.email.trim() && !draft.email.includes("@")) return setError("That email doesn't look right.");
    setSaving(true);
    const res = await fetch("/api/admin/move-in-coordinator/owner", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId, ...draft }),
    });
    setSaving(false);
    if (!res.ok) return setError("Couldn't save. Try again.");
    setOwner({ name: draft.name.trim(), email: draft.email.trim(), phone: draft.phone.trim() });
    setOpen(false);
    onChanged(draft.name.trim() || null, draft.email.trim() || null);
  }

  const field = (k: keyof OwnerInfo, placeholder: string, type = "text") => (
    <input value={draft[k]} type={type} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} placeholder={placeholder}
      style={{ ...inputStyle, width: "100%", boxSizing: "border-box", minWidth: 0 }} />
  );
  const missing = owner && !owner.email;

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: TEXT_SEC, margin: "0 0 4px" }}>Owner</p>
          <p style={{ fontSize: 20, fontWeight: 700, color: TEXT, margin: 0 }}>{owner === null ? "…" : owner.name || "No owner on file"}</p>
          {owner && (owner.email || owner.phone) && (
            <p style={{ fontSize: 15, color: TEXT_SEC, margin: "2px 0 0", overflowWrap: "anywhere" }}>{[owner.email, owner.phone].filter(Boolean).join(" · ")}</p>
          )}
          {missing && <p style={{ fontSize: 15, color: AMBER, fontWeight: 600, margin: "4px 0 0" }}>No email yet. The owner&apos;s copy of the report goes to this address.</p>}
        </div>
        {!open && owner && (
          <button onClick={() => { setDraft(owner); setOpen(true); }} style={{ ...smallGhostButton, minHeight: 48 }}>
            {owner.name || owner.email ? "Edit owner" : "Add owner"}
          </button>
        )}
      </div>
      {open && (
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            {field("name", "Owner's name")}
            {field("email", "Owner's email", "email")}
            {field("phone", "Owner's phone", "tel")}
          </div>
          {error && <p style={{ color: ACCENT, fontSize: 16, margin: "12px 0 0" }}>{error}</p>}
          <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 18 }}>
            <button onClick={save} disabled={saving} style={{ ...bigButton(ACCENT), padding: "16px 26px", fontSize: 17 }}>{saving ? "Saving…" : "Save owner"}</button>
            <button onClick={() => { setOpen(false); setError(""); }} style={{ background: "none", border: "none", color: TEXT_SEC, fontSize: 16, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Who's moving in ─────────────────────────────────────────────────────
// For when the approved tenant fell through and someone else is taking the
// home: remove them, add the person who viewed or applied.
function TenantSection({ state, onChanged }: { state: State; onChanged: (s: Session, tenants: TenantRow[]) => void }) {
  const [open, setOpen] = useState(false);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [current, setCurrent] = useState<TenantRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const sessionId = state.session.id;

  useEffect(() => {
    fetch(`/api/admin/move-in-coordinator/tenants?sessionId=${sessionId}`).then((r) => r.json()).then((d) => {
      setCurrent(d.tenants ?? []);
      setCandidates(d.candidates ?? []);
    }).catch(() => setCurrent([]));
  }, [sessionId]);

  const names = (current ?? []).map((t) => t.name).filter(Boolean);
  const sent = state.session.status !== "draft";

  async function save() {
    setError("");
    if (!tenants.some((t) => t.name.trim())) return setError("Add at least one tenant.");
    if (sent && !confirm("The report already went out. Changing the tenant starts a new version for the new tenant to sign. Continue?")) return;
    setSaving(true);
    const res = await fetch("/api/admin/move-in-coordinator/tenants", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, tenants }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(body.error || "Couldn't save. Try again.");
    const kept = tenants.filter((t) => t.name.trim());
    setCurrent(kept);
    setOpen(false);
    onChanged(body.session, kept);
  }

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 700, color: TEXT_SEC, margin: "0 0 4px" }}>Who&apos;s moving in</p>
          <p style={{ fontSize: 20, fontWeight: 700, color: TEXT, margin: 0 }}>{current === null ? "…" : names.length ? names.join(", ") : "No tenant yet"}</p>
        </div>
        {!open && (
          <button onClick={() => { setTenants(current?.length ? current : [{ name: "", email: "" }]); setOpen(true); }}
            style={{ ...smallGhostButton, minHeight: 48 }}>Change tenant</button>
        )}
      </div>
      {open && (
        <div style={{ marginTop: 18 }}>
          <MoveInTenants tenants={tenants} onChange={setTenants} candidates={candidates} />
          {error && <p style={{ color: ACCENT, fontSize: 16, margin: "12px 0 0" }}>{error}</p>}
          <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 18 }}>
            <button onClick={save} disabled={saving} style={{ ...bigButton(ACCENT), padding: "16px 26px", fontSize: 17 }}>{saving ? "Saving…" : "Save tenants"}</button>
            <button onClick={() => { setOpen(false); setError(""); }} style={{ background: "none", border: "none", color: TEXT_SEC, fontSize: 16, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Step 1: Start ────────────────────────────────────────────────────────
const DEFAULT_METERS = ["Hydro", "Gas", "Water"];

function StartStep({ state, onSaved, onNext }: { state: State; onSaved: (s: Session) => void; onNext: () => void }) {
  const [inspector, setInspector] = useState(state.session.inspector_name ?? "");
  const [moveInDate, setMoveInDate] = useState(state.session.move_in_date ?? new Date().toISOString().split("T")[0]);
  const [meters, setMeters] = useState<{ utility: string; reading: string }[]>(
    state.session.meter_readings?.length ? state.session.meter_readings : DEFAULT_METERS.map((utility) => ({ utility, reading: "" })),
  );
  const [saving, setSaving] = useState(false);

  async function save(andNext: boolean) {
    setSaving(true);
    const res = await fetch(`/api/admin/leasing/properties/${state.campaign.id}/move-in/session`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: state.session.id, inspector_name: inspector, move_in_date: moveInDate, meter_readings: meters.filter((m) => m.utility.trim() && m.reading.trim()) }),
    });
    setSaving(false);
    if (res.ok) { onSaved(await res.json()); if (andNext) onNext(); }
  }

  return (
    <Card>
      <SectionTitle>Start This Move-In</SectionTitle>
      <div style={{ height: 12 }} />
      <Field label="Inspector Name">
        <input value={inspector} onChange={(e) => setInspector(e.target.value)} style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }} placeholder="Your name" />
      </Field>
      <Field label="Move-In Date">
        <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} style={{ ...inputStyle, width: "100%", boxSizing: "border-box" }} />
      </Field>
      <Field label="Meter Readings (optional)">
        {meters.map((m, i) => (
          <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <input value={m.utility} onChange={(e) => setMeters(meters.map((x, j) => j === i ? { ...x, utility: e.target.value } : x))} placeholder="Hydro / Gas / Water" style={{ ...inputStyle, flex: 1 }} />
            <input value={m.reading} onChange={(e) => setMeters(meters.map((x, j) => j === i ? { ...x, reading: e.target.value } : x))} placeholder="Reading" style={{ ...inputStyle, width: 120 }} />
            <button onClick={() => setMeters(meters.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: ACCENT, cursor: "pointer" }}>✕</button>
          </div>
        ))}
        <button onClick={() => setMeters([...meters, { utility: "", reading: "" }])} style={{ ...smallGhostButton }}>+ Add Meter Reading</button>
      </Field>
      <button onClick={() => save(true)} disabled={saving} style={{ ...bigButton(ACCENT), width: "100%", marginTop: 12 }}>
        {saving ? "Saving…" : "Continue to Rooms →"}
      </button>
    </Card>
  );
}

// ── Step 2: Rooms ────────────────────────────────────────────────────────
let tempIdCounter = 0;
const tempId = () => `temp-${Date.now()}-${tempIdCounter++}`;

function RoomsStep({ campaignId, state, setState, onSaved, onNext, uploads }: { campaignId: string; state: State; setState: (updater: State | ((prev: State) => State)) => void; onSaved: () => void; onNext: () => void; uploads: ReturnType<typeof useUploadQueue> }) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState(state.rooms[0]?.id ?? null);
  const [customRoomOpen, setCustomRoomOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [newItemLabel, setNewItemLabel] = useState("");
  const room = state.rooms.find((r) => r.id === activeRoom) ?? null;
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);

  // Adds immediately with a temp id (no waiting on the network to see it
  // appear), then swaps in the real row once the server confirms — this is
  // what was causing the "adding an item takes too much lag" complaint.
  async function addRoom(name: string) {
    if (!name.trim()) return;
    // The room arrives with its usual checklist already on it — no tapping
    // "+ Walls", "+ Flooring"… one by one.
    const labels = suggestedItems(name.trim());
    const tempRoomId = tempId();
    const tempItems: Item[] = labels.map((label) => ({ id: tempId(), room_id: tempRoomId, label, condition: "not_inspected", notes: null, repair_needed: false, photos: [] }));
    const temp: Room = { id: tempRoomId, session_id: state.session.id, name: name.trim(), sort_order: state.rooms.length, items: tempItems };
    setState({ ...state, rooms: [...state.rooms, temp] });
    setActiveRoom(temp.id);
    setNewRoomName("");
    setCustomRoomOpen(false);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/rooms`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: state.session.id, name: name.trim(), items: labels }),
    });
    if (res.ok) {
      const created: Room = await res.json();
      // Anything tapped while the room was still saving (condition, notes,
      // "mark the rest Good") is carried over onto the real rows and saved,
      // instead of being dropped when the temp ids are swapped out.
      const local = latest.current.rooms.find((r) => r.id === temp.id);
      const pending: { id: string; patch: Partial<Item> }[] = [];
      const items = created.items.map((it, i) => {
        const l = local?.items.find((x) => x.id === tempItems[i]?.id);
        if (!l) return it;
        const patch: Partial<Item> = {};
        if (l.condition !== it.condition) patch.condition = l.condition;
        if (l.notes) patch.notes = l.notes;
        if (l.repair_needed) patch.repair_needed = true;
        if (Object.keys(patch).length) pending.push({ id: it.id, patch });
        return { ...it, ...patch };
      });
      setState((prev) => ({ ...prev, rooms: prev.rooms.map((r) => r.id === temp.id ? { ...created, items } : r) }));
      setActiveRoom((cur) => cur === temp.id ? created.id : cur);
      await Promise.all(pending.map(({ id, patch }) => fetch(`/api/admin/leasing/properties/${campaignId}/move-in/items/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
      })));
    }
    onSaved();
  }

  async function removeRoom(roomId: string) {
    if (!confirm("Remove this room and all its items?")) return;
    const rooms = state.rooms.filter((r) => r.id !== roomId);
    setState({ ...state, rooms });
    if (activeRoom === roomId) setActiveRoom(rooms[0]?.id ?? null);
    if (!roomId.startsWith("temp-")) await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/rooms/${roomId}`, { method: "DELETE" });
  }

  async function addItem(roomId: string, label: string) {
    if (!label.trim()) return;
    const temp: Item = { id: tempId(), room_id: roomId, label: label.trim(), condition: "not_inspected", notes: null, repair_needed: false, photos: [] };
    setState((prev) => ({ ...prev, rooms: prev.rooms.map((r) => r.id === roomId ? { ...r, items: [...r.items, temp] } : r) }));
    setNewItemLabel("");
    setCustomItemOpen(false);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/items`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId, label: label.trim() }),
    });
    if (res.ok) {
      const item = await res.json();
      setState((prev) => ({ ...prev, rooms: prev.rooms.map((r) => r.id === roomId ? { ...r, items: r.items.map((it) => it.id === temp.id ? item : it) } : r) }));
    }
    onSaved();
  }

  function updateItemLocal(itemId: string, patch: Partial<Item>) {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => ({ ...r, items: r.items.map((it) => it.id === itemId ? { ...it, ...patch } : it) })),
    }));
  }

  // One tap for everything not yet checked in this room. Only the items
  // still 'not_inspected' change, and it's an explicit tap — nothing
  // becomes "Good" on its own.
  async function markRestGood(roomId: string) {
    const target = latest.current.rooms.find((r) => r.id === roomId);
    if (!target) return;
    const ids = target.items.filter((it) => it.condition === "not_inspected").map((it) => it.id);
    if (!ids.length) return;
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => r.id === roomId ? { ...r, items: r.items.map((it) => ids.includes(it.id) ? { ...it, condition: "good" as Condition } : it) } : r),
    }));
    const saved = ids.filter((id) => !id.startsWith("temp-")); // temp ones are saved when the room finishes creating
    if (saved.length) {
      await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/items`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: saved, condition: "good" }),
      });
    }
    onSaved();
  }

  async function saveItem(itemId: string, patch: Partial<Item>) {
    updateItemLocal(itemId, patch);
    if (itemId.startsWith("temp-")) return; // still waiting on the create — the eventual swap-in already carries this state's starting values; condition taps that land before the create resolves are rare and self-correct on next tap
    await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/items/${itemId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
    });
    onSaved();
  }

  async function removeItem(roomId: string, itemId: string) {
    setState({ ...state, rooms: state.rooms.map((r) => r.id === roomId ? { ...r, items: r.items.filter((it) => it.id !== itemId) } : r) });
    if (!itemId.startsWith("temp-")) await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/items/${itemId}`, { method: "DELETE" });
  }

  async function uploadPhoto(itemId: string, file: File, itemLabel: string) {
    const stamped = await stampAndResizePhoto(file, `${room?.name ?? ""} — ${itemLabel}`);
    const fd = new FormData();
    fd.append("photo", stamped, "photo.jpg");
    fd.append("targetType", "item");
    fd.append("targetId", itemId);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/photos`, { method: "POST", body: fd });
    if (res.ok) {
      const { photos } = await res.json();
      updateItemLocal(itemId, { photos });
      onSaved();
    }
  }

  const roomSuggestions = remainingRooms(state.rooms);
  const nextRoom = room ? nextRoomAfter(room.name, state.rooms) : null;
  // The camera needs real ids to file photos under — wait for a just-added room to finish saving.
  const roomSaving = !!room && (room.id.startsWith("temp-") || room.items.some((it) => it.id.startsWith("temp-")));
  const cameraTargets: CameraTarget[] = room
    ? [{ type: "room", id: room.id, label: "Whole room" }, ...room.items.map((it) => ({ type: "item" as const, id: it.id, label: it.label }))]
    : [];
  async function capture(target: CameraTarget, source: HTMLVideoElement | Blob) {
    // Grab + stamp the frame right away (the video keeps moving); upload later.
    const blob = await stampAndResizePhoto(source, target.type === "room" ? `${room?.name ?? ""}` : `${room?.name ?? ""} — ${target.label}`);
    uploads.enqueue(target.type, target.id, blob);
  }

  const restCount = room ? room.items.filter((it) => it.condition === "not_inspected").length : 0;
  const roomComplete = room && room.items.length > 0 && room.items.every((it) => it.condition !== "not_inspected");
  const itemSuggestions = room ? suggestedItems(room.name).filter((s) => !room.items.some((it) => it.label.toLowerCase() === s.toLowerCase())) : [];

  return (
    <div className="mic-rooms">
      <aside className="mic-side">
      {/* Room tabs — current room always obvious */}
      <div className="mic-roomlist">
        {state.rooms.map((r) => {
          const done = r.items.length > 0 && r.items.every((it) => it.condition !== "not_inspected");
          const checked = r.items.filter((it) => it.condition !== "not_inspected").length;
          return (
            <button key={r.id} onClick={() => setActiveRoom(r.id)} style={{
              flexShrink: 0, padding: "14px 18px", minHeight: 52, borderRadius: 12, border: `2px solid ${activeRoom === r.id ? NAVY : done ? "#BFD8C8" : BORDER}`,
              backgroundColor: activeRoom === r.id ? NAVY : done ? "#EEF5F0" : SURFACE, color: activeRoom === r.id ? "#FFFFFF" : TEXT,
              fontWeight: 700, fontSize: 16, cursor: "pointer", whiteSpace: "nowrap",
              display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
            }}>
              <span>{done ? "✓ " : ""}{r.name}</span>
              {r.items.length > 0 && <span style={{ fontSize: 14, fontWeight: 600, opacity: 0.75 }}>{checked}/{r.items.length}</span>}
            </button>
          );
        })}
      </div>

      {/* Suggested next room — this is "the flow": tap to add + jump straight in */}
      <div className="mic-addlist">
        <span style={{ fontSize: 15, fontWeight: 700, color: TEXT_SEC, marginTop: 6 }}>Add a room</span>
        {roomSuggestions.map((name) => (
          <button key={name} onClick={() => addRoom(name)} style={{ ...smallGhostButton }}>+ {name}</button>
        ))}
        {!customRoomOpen ? (
          <button onClick={() => setCustomRoomOpen(true)} style={{ ...smallGhostButton, color: TEXT_MUT }}>+ Other…</button>
        ) : (
          <>
            <input autoFocus value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} placeholder="Room name…"
              onKeyDown={(e) => e.key === "Enter" && addRoom(newRoomName)} style={{ ...inputStyle, minWidth: 160 }} />
            <button onClick={() => addRoom(newRoomName)} style={{ ...smallGhostButton }}>Add</button>
          </>
        )}
      </div>
      </aside>

      <div className="mic-main">
      {room ? (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <SectionTitle>{room.name}</SectionTitle>
            <button onClick={() => removeRoom(room.id)} style={{ fontSize: 15, color: ACCENT, background: "none", border: "none", cursor: "pointer", padding: "12px 8px" }}>Remove Room</button>
          </div>

          <button onClick={() => setCameraOpen(true)} disabled={roomSaving} style={{ ...bigButton(NAVY), width: "100%", margin: "8px 0 12px", opacity: roomSaving ? 0.5 : 1 }}>
            📷 Take Photos of {room.name}
          </button>
          {(room.photos?.length ?? 0) > 0 && (
            <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14 }}>
              {room.photos!.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={p.url} alt="" style={{ width: 96, height: 96, borderRadius: 8, objectFit: "cover", flexShrink: 0, border: `1px solid ${BORDER}` }} />
              ))}
            </div>
          )}
          {cameraOpen && (
            <RapidCamera
              title={room.name}
              targets={cameraTargets}
              onCapture={capture}
              onClose={() => setCameraOpen(false)}
              queueStatus={{ pending: uploads.pending, failed: uploads.failed }}
            />
          )}

          {room.items.length === 0 && (
            <p style={{ fontSize: 16, color: TEXT_SEC, margin: "0 0 14px" }}>What goes here? Tap the usual things to check in a {room.name.toLowerCase()}, or add your own below.</p>
          )}
          {restCount > 0 && (
            <div style={{ margin: "4px 0 14px" }}>
              <p style={{ fontSize: 16, color: TEXT_SEC, margin: "0 0 10px" }}>Tap only what has a problem. Then mark everything else Good in one go.</p>
              <button onClick={() => markRestGood(room.id)} style={{ ...bigButton(GREEN), width: "100%" }}>
                ✓ Mark the rest Good ({restCount})
              </button>
            </div>
          )}

          <div className="mic-items">
          {room.items.map((item) => (
            <div key={item.id} style={{ borderTop: `1px solid ${BORDER}`, padding: "18px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontSize: 18, fontWeight: 700, color: TEXT }}>{item.label}</span>
                <button onClick={() => removeItem(room.id, item.id)} aria-label={`Remove ${item.label}`} style={{ background: "none", border: "none", color: TEXT_MUT, cursor: "pointer", fontSize: 18, width: 44, height: 44 }}>✕</button>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                {CONDITIONS.map((c) => (
                  <button key={c.value} onClick={() => saveItem(item.id, { condition: c.value })} style={{
                    padding: "12px 20px", minHeight: 48, borderRadius: 24, border: `2px solid ${item.condition === c.value ? c.color : BORDER}`,
                    backgroundColor: item.condition === c.value ? c.color : SURFACE, color: item.condition === c.value ? "#FFFFFF" : TEXT_SEC,
                    fontSize: 15, fontWeight: 700, cursor: "pointer",
                  }}>
                    {c.label}
                  </button>
                ))}
              </div>
              {/* Notes and the repair box only matter when something's wrong — hidden for Good / N/A to keep the walk short */}
              {(item.condition === "existing_damage" || item.condition === "needs_attention" || item.notes || item.repair_needed) && (
                <>
                  <textarea
                    value={item.notes ?? ""} onChange={(e) => updateItemLocal(item.id, { notes: e.target.value })}
                    onBlur={(e) => saveItem(item.id, { notes: e.target.value })}
                    placeholder="What's wrong? e.g. scuff by the door, 10cm" rows={2}
                    style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 8, resize: "vertical" }}
                  />
                  <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, cursor: "pointer" }}>
                    <input type="checkbox" checked={item.repair_needed} onChange={(e) => saveItem(item.id, { repair_needed: e.target.checked })} style={{ width: 24, height: 24, accentColor: ACCENT }} />
                    <span style={{ fontSize: 14, color: TEXT }}>Repair needed</span>
                  </label>
                </>
              )}
              <PhotoStrip photos={item.photos} onAdd={(file) => uploadPhoto(item.id, file, item.label)} />
            </div>
          ))}
          </div>

          {/* Suggested items — answers "what goes in the text box" by not having a blank text box */}
          {itemSuggestions.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 16 }}>
              {itemSuggestions.map((label) => (
                <button key={label} onClick={() => addItem(room.id, label)} style={{ ...smallGhostButton }}>+ {label}</button>
              ))}
            </div>
          )}
          <div style={{ marginTop: 10 }}>
            {!customItemOpen ? (
              <button onClick={() => setCustomItemOpen(true)} style={{ ...smallGhostButton, color: TEXT_MUT }}>+ Add a custom item…</button>
            ) : (
              <div style={{ display: "flex", gap: 8 }}>
                <input autoFocus value={newItemLabel} onChange={(e) => setNewItemLabel(e.target.value)} placeholder="e.g. Ceiling fan, Closet doors…"
                  style={{ ...inputStyle, flex: 1 }} onKeyDown={(e) => e.key === "Enter" && addItem(room.id, newItemLabel)} />
                <button onClick={() => addItem(room.id, newItemLabel)} style={{ ...bigButton(NAVY), padding: "12px 20px" }}>Add</button>
              </div>
            )}
          </div>

          {roomComplete && (
            <div style={{ marginTop: 20, backgroundColor: "#E5EDE8", borderRadius: 12, padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: GREEN }}>✓ {room.name} done.</span>
              {nextRoom && (
                <button onClick={() => addRoom(nextRoom)} style={{ ...bigButton(GREEN), padding: "10px 18px", fontSize: 16 }}>
                  Next: {nextRoom} →
                </button>
              )}
            </div>
          )}
        </Card>
      ) : (
        <Card><p style={{ color: TEXT_MUT }}>Tap a section above to start. It follows your Property Survey, from General Exterior to Mechanical. Skip any the home doesn&apos;t have.</p></Card>
      )}

      <button onClick={onNext} style={{ ...bigButton(ACCENT), width: "100%", marginTop: 20 }}>I'm Done With Rooms — Continue →</button>
      </div>
    </div>
  );
}

function PhotoStrip({ photos, onAdd }: { photos: Photo[]; onAdd: (file: File) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
      {photos.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={p.url} alt="" style={{ width: 96, height: 96, borderRadius: 8, objectFit: "cover", flexShrink: 0, border: `1px solid ${BORDER}` }} />
      ))}
      <button onClick={() => fileRef.current?.click()} style={{ width: 96, height: 96, borderRadius: 8, border: `2px dashed ${BORDER}`, backgroundColor: BG, color: TEXT_MUT, fontSize: 24, cursor: "pointer", flexShrink: 0 }}>
        +
      </button>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onAdd(f); e.target.value = ""; }} />
    </div>
  );
}

// ── Step 3: Appliances & Keys ────────────────────────────────────────────
const KEY_SUGGESTIONS = ["Front door key", "Back door key", "Mailbox key", "Garage remote", "Building fob"];
const APPLIANCE_SUGGESTIONS = ["Fridge", "Stove / Oven", "Microwave", "Dishwasher", "Washer", "Dryer", "Water Heater", "Furnace / HVAC", "Air Conditioner"];

function AppliancesStep({ campaignId, state, setState, onSaved, onNext }: { campaignId: string; state: State; setState: (updater: State | ((prev: State) => State)) => void; onSaved: () => void; onNext: () => void }) {
  const [customApplianceOpen, setCustomApplianceOpen] = useState(false);
  const [newAppliance, setNewAppliance] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newKeyQty, setNewKeyQty] = useState("1");

  async function addAppliance(name: string) {
    if (!name.trim()) return;
    const temp: Appliance = { id: tempId(), session_id: state.session.id, name: name.trim(), location: null, cosmetic_condition: "good", test_status: "not_tested", brand: null, model: null, serial_number: null, photos: [] };
    setState((prev) => ({ ...prev, appliances: [...prev.appliances, temp] }));
    setNewAppliance("");
    setCustomApplianceOpen(false);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/appliances`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: state.session.id, name: name.trim() }),
    });
    if (res.ok) {
      const created = await res.json();
      setState((prev) => ({ ...prev, appliances: prev.appliances.map((a) => a.id === temp.id ? created : a) }));
    }
    onSaved();
  }

  function updateApplianceLocal(id: string, patch: Partial<Appliance>) {
    setState((prev) => ({ ...prev, appliances: prev.appliances.map((a) => a.id === id ? { ...a, ...patch } : a) }));
  }
  async function saveAppliance(id: string, patch: Partial<Appliance>) {
    updateApplianceLocal(id, patch);
    if (id.startsWith("temp-")) return;
    await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/appliances/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    onSaved();
  }
  async function removeAppliance(id: string) {
    setState({ ...state, appliances: state.appliances.filter((a) => a.id !== id) });
    if (!id.startsWith("temp-")) await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/appliances/${id}`, { method: "DELETE" });
  }
  async function uploadAppliancePhoto(id: string, file: File, name: string) {
    const stamped = await stampAndResizePhoto(file, name);
    const fd = new FormData();
    fd.append("photo", stamped, "photo.jpg"); fd.append("targetType", "appliance"); fd.append("targetId", id);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/photos`, { method: "POST", body: fd });
    if (res.ok) { const { photos } = await res.json(); updateApplianceLocal(id, { photos }); onSaved(); }
  }

  async function addKey(name = newKey, qty = Number(newKeyQty) || 1) {
    if (!name.trim()) return;
    const temp: KeyRow = { id: tempId(), session_id: state.session.id, item_name: name.trim(), quantity: qty };
    setState((prev) => ({ ...prev, keys: [...prev.keys, temp] }));
    setNewKey(""); setNewKeyQty("1");
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/keys`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: state.session.id, item_name: temp.item_name, quantity: temp.quantity }),
    });
    if (res.ok) {
      const created = await res.json();
      setState((prev) => ({ ...prev, keys: prev.keys.map((k) => k.id === temp.id ? created : k) }));
    }
    onSaved();
  }
  async function removeKey(id: string) {
    setState({ ...state, keys: state.keys.filter((k) => k.id !== id) });
    if (!id.startsWith("temp-")) await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/keys/${id}`, { method: "DELETE" });
  }

  const untested = state.appliances.filter((a) => a.test_status === "not_tested");
  async function markAllWorking() {
    await Promise.all(untested.map((a) => saveAppliance(a.id, { test_status: "working" })));
  }

  const keySuggestions = KEY_SUGGESTIONS.filter((k) => !state.keys.some((x) => x.item_name.toLowerCase() === k.toLowerCase()));

  const applianceSuggestions = APPLIANCE_SUGGESTIONS.filter((s) => !state.appliances.some((a) => a.name.toLowerCase() === s.toLowerCase()));

  return (
    <div>
      <Card>
        <SectionTitle>Appliances</SectionTitle>
        {untested.length > 1 && (
          <button onClick={markAllWorking} style={{ ...bigButton(GREEN), width: "100%", margin: "8px 0 12px" }}>
            ✓ Tested — all working ({untested.length})
          </button>
        )}
        <div className="mic-items">
        {state.appliances.map((a) => (
          <div key={a.id} style={{ borderTop: `1px solid ${BORDER}`, padding: "18px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span style={{ fontSize: 18, fontWeight: 700 }}>{a.name}</span>
              <button onClick={() => removeAppliance(a.id)} aria-label={`Remove ${a.name}`} style={{ background: "none", border: "none", color: TEXT_MUT, cursor: "pointer", fontSize: 18, width: 44, height: 44 }}>✕</button>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: TEXT_MUT, alignSelf: "center", marginRight: 4 }}>CONDITION</span>
              {CONDITIONS.map((c) => (
                <button key={c.value} onClick={() => saveAppliance(a.id, { cosmetic_condition: c.value })} style={{
                  padding: "10px 16px", minHeight: 44, borderRadius: 22, border: `2px solid ${a.cosmetic_condition === c.value ? c.color : BORDER}`,
                  backgroundColor: a.cosmetic_condition === c.value ? c.color : SURFACE, color: a.cosmetic_condition === c.value ? "#FFF" : TEXT_SEC, fontSize: 14, fontWeight: 700, cursor: "pointer",
                }}>{c.label}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: TEXT_MUT, alignSelf: "center", marginRight: 4 }}>TESTED</span>
              {(["working", "issue", "not_tested"] as const).map((t) => (
                <button key={t} onClick={() => saveAppliance(a.id, { test_status: t })} style={{
                  padding: "10px 16px", minHeight: 44, borderRadius: 22, border: `2px solid ${a.test_status === t ? NAVY : BORDER}`,
                  backgroundColor: a.test_status === t ? NAVY : SURFACE, color: a.test_status === t ? "#FFF" : TEXT_SEC, fontSize: 15, fontWeight: 700, cursor: "pointer",
                }}>{t === "not_tested" ? "Not Tested" : t === "working" ? "Working" : "Issue Observed"}</button>
              ))}
            </div>
            <PhotoStrip photos={a.photos} onAdd={(f) => uploadAppliancePhoto(a.id, f, a.name)} />
          </div>
        ))}
        </div>
        {applianceSuggestions.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 16 }}>
            {applianceSuggestions.map((name) => (
              <button key={name} onClick={() => addAppliance(name)} style={{ ...smallGhostButton }}>+ {name}</button>
            ))}
          </div>
        )}
        <div style={{ marginTop: 10 }}>
          {!customApplianceOpen ? (
            <button onClick={() => setCustomApplianceOpen(true)} style={{ ...smallGhostButton, color: TEXT_MUT }}>+ Add a custom appliance…</button>
          ) : (
            <div style={{ display: "flex", gap: 8 }}>
              <input autoFocus value={newAppliance} onChange={(e) => setNewAppliance(e.target.value)} placeholder="e.g. Wine fridge, Garburator…"
                style={{ ...inputStyle, flex: 1 }} onKeyDown={(e) => e.key === "Enter" && addAppliance(newAppliance)} />
              <button onClick={() => addAppliance(newAppliance)} style={{ ...bigButton(NAVY), padding: "12px 20px" }}>Add</button>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <SectionTitle>Keys, Fobs & Remotes</SectionTitle>
        {state.keys.map((k) => (
          <div key={k.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderTop: `1px solid ${BORDER}` }}>
            <span style={{ fontSize: 14 }}>{k.item_name} — Qty {k.quantity}</span>
            <button onClick={() => removeKey(k.id)} style={{ background: "none", border: "none", color: TEXT_MUT, cursor: "pointer" }}>✕</button>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="e.g. Front door key" style={{ ...inputStyle, flex: 1 }} />
          <input value={newKeyQty} onChange={(e) => setNewKeyQty(e.target.value)} type="number" min={1} style={{ ...inputStyle, width: 70 }} />
          <button onClick={() => addKey()} style={{ ...bigButton(NAVY), padding: "12px 20px" }}>+ Add</button>
        </div>
        {keySuggestions.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
            {keySuggestions.map((k) => (
              <button key={k} onClick={() => addKey(k, 1)} style={{ ...smallGhostButton }}>+ {k}</button>
            ))}
          </div>
        )}
      </Card>

      <button onClick={onNext} style={{ ...bigButton(ACCENT), width: "100%", marginTop: 4 }}>Continue to Welcome Guide →</button>
    </div>
  );
}

// ── Step 4: Welcome Guide ────────────────────────────────────────────────
const GUIDE_FIELDS: { key: keyof WelcomeGuide; label: string; placeholder: string }[] = [
  { key: "garbage_instructions", label: "Garbage & Recycling", placeholder: "Collection day, bin locations…" },
  { key: "parking_details", label: "Parking", placeholder: "Spot number, visitor parking rules…" },
  { key: "mailbox_details", label: "Mailbox", placeholder: "Location, key info…" },
  { key: "utility_info", label: "Utilities", placeholder: "What's included, how to set up accounts…" },
  { key: "appliance_instructions", label: "Appliance Instructions", placeholder: "Anything unusual about how appliances work…" },
  { key: "maintenance_contact", label: "Maintenance & Emergency Contact", placeholder: "Who to call, and when…" },
  { key: "other_notes", label: "Other Notes (shared with tenant)", placeholder: "" },
];

function GuideStep({ campaignId, state, setState, onSaved, onNext }: { campaignId: string; state: State; setState: (updater: State | ((prev: State) => State)) => void; onSaved: () => void; onNext: () => void }) {
  const [guide, setGuide] = useState<Partial<WelcomeGuide>>(state.welcomeGuide ?? {});
  const [saving, setSaving] = useState(false);
  const propertyId = state.session.property_id;

  async function save(andNext: boolean) {
    if (!propertyId) { if (andNext) onNext(); return; }
    setSaving(true);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/welcome-guide`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId, ...guide }),
    });
    setSaving(false);
    if (res.ok) { const saved = await res.json(); setState({ ...state, welcomeGuide: saved }); onSaved(); if (andNext) onNext(); }
  }

  return (
    <Card>
      <SectionTitle>Welcome Guide</SectionTitle>
      <p style={{ fontSize: 16, color: TEXT_SEC, margin: "0 0 20px" }}>Saved once per property — reused automatically for every future tenancy here.</p>
      {GUIDE_FIELDS.map((f) => (
        <Field key={f.key} label={f.label}>
          <textarea value={(guide[f.key] as string) ?? ""} onChange={(e) => setGuide({ ...guide, [f.key]: e.target.value })} placeholder={f.placeholder} rows={2} style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical" }} />
        </Field>
      ))}
      <Field label="Internal Notes — staff only, never shared with tenants or owners">
        <textarea value={guide.internal_notes ?? ""} onChange={(e) => setGuide({ ...guide, internal_notes: e.target.value })} rows={2}
          style={{ ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical", backgroundColor: "#FFF7ED", borderColor: "#FBBF24" }} />
      </Field>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={() => save(false)} disabled={saving} style={{ ...bigButton(SURFACE, NAVY), border: `2px solid ${BORDER}`, flex: 1 }}>{saving ? "Saving…" : "Save"}</button>
        <button onClick={() => save(true)} disabled={saving} style={{ ...bigButton(ACCENT), flex: 2 }}>Continue to Review & Sign →</button>
      </div>
    </Card>
  );
}

// ── Step 5: Review & Sign ────────────────────────────────────────────────
function ReviewStep({ campaignId, state, setState, onFinished }: { campaignId: string; state: State; setState: (updater: State | ((prev: State) => State)) => void; onFinished: () => void }) {
  const [inspectorSig, setInspectorSig] = useState<string | null>(null);
  const [inspectorName, setInspectorName] = useState(state.session.inspector_name ?? "");
  const [tenantSig, setTenantSig] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState(state.application?.legal_name ?? "");
  const [signing, setSigning] = useState<"inspector" | "tenant" | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");

  const version = state.session.report_version;
  const inspectorSigned = state.signatures.some((s) => s.signer_role === "inspector" && s.report_version === version);
  const tenantSigned = state.signatures.filter((s) => s.signer_role === "tenant" && s.report_version === version);

  async function submitSignature(role: "inspector" | "tenant", name: string, data: string) {
    setSigning(role);
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/signatures`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: state.session.id, reportVersion: version, signerName: name, signerRole: role, signatureData: data }),
    });
    setSigning(null);
    if (res.ok) {
      const sig = await res.json();
      setState({ ...state, signatures: [...state.signatures, sig] });
      if (role === "inspector") setInspectorSig(null); else setTenantSig(null);
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.error || "Failed to save signature.");
    }
  }

  async function finish() {
    setFinishing(true);
    setError("");
    const res = await fetch(`/api/admin/leasing/properties/${campaignId}/move-in/finish`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: state.session.id }),
    });
    const body = await res.json().catch(() => ({}));
    setFinishing(false);
    if (!res.ok) { setError(body.error || "Something went wrong."); return; }
    setState({ ...state, session: { ...state.session, status: "completed" }, documents: [body.reportDoc, body.guideDoc].filter(Boolean) });
    onFinished();
  }

  const totalItems = state.rooms.reduce((n, r) => n + r.items.length, 0);
  const inspectedItems = state.rooms.reduce((n, r) => n + r.items.filter((i) => i.condition !== "not_inspected").length, 0);
  const flagged = state.rooms.flatMap((r) => r.items.filter((i) => i.repair_needed || i.condition === "existing_damage" || i.condition === "needs_attention"));

  return (
    <div>
      <Card>
        <SectionTitle>Summary</SectionTitle>
        <SummaryRow label="Rooms inspected" value={`${state.rooms.filter((r) => r.items.length > 0).length}/${state.rooms.length}`} />
        <SummaryRow label="Items reviewed" value={`${inspectedItems}/${totalItems}`} />
        <SummaryRow label="Flagged (damage / needs attention / repair)" value={String(flagged.length)} warn={flagged.length > 0} />
        <SummaryRow label="Appliances logged" value={String(state.appliances.length)} />
        <SummaryRow label="Keys/fobs recorded" value={String(state.keys.length)} />
        {flagged.length > 0 && (
          <div style={{ marginTop: 12 }}>
            {flagged.map((it) => (
              <p key={it.id} style={{ fontSize: 15, color: AMBER, margin: "0 0 4px" }}>• {it.label}{it.notes ? ` — ${it.notes}` : ""}</p>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>Signatures</SectionTitle>
        <p style={{ fontSize: 15, color: TEXT_MUT, marginTop: -10, marginBottom: 16 }}>Report version {version}. Signing again after further edits requires starting a new version.</p>

        <div style={{ marginBottom: 24 }}>
          <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Inspector</p>
          {inspectorSigned ? (
            <p style={{ fontSize: 16, color: GREEN }}>✓ Signed</p>
          ) : (
            <>
              <input value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} placeholder="Inspector's full name" style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }} />
              <SignaturePad onChange={setInspectorSig} />
              <button
                onClick={() => inspectorSig && inspectorName.trim() && submitSignature("inspector", inspectorName, inspectorSig)}
                disabled={!inspectorSig || !inspectorName.trim() || signing === "inspector"}
                style={{ ...bigButton(NAVY), width: "100%", marginTop: 10, opacity: !inspectorSig || !inspectorName.trim() ? 0.5 : 1 }}
              >
                {signing === "inspector" ? "Saving…" : "Submit Inspector Signature"}
              </button>
            </>
          )}
        </div>

        <div>
          <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Tenant{tenantSigned.length > 0 ? ` (${tenantSigned.length} signed)` : ""}</p>
          {tenantSigned.map((s) => <p key={s.id} style={{ fontSize: 16, color: GREEN, margin: "0 0 4px" }}>✓ {s.signer_name}</p>)}
          <input value={tenantName} onChange={(e) => setTenantName(e.target.value)} placeholder="Tenant's full name" style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10, marginTop: 10 }} />
          <SignaturePad onChange={setTenantSig} />
          <button
            onClick={() => tenantSig && tenantName.trim() && submitSignature("tenant", tenantName, tenantSig)}
            disabled={!tenantSig || !tenantName.trim() || signing === "tenant"}
            style={{ ...bigButton(NAVY), width: "100%", marginTop: 10, opacity: !tenantSig || !tenantName.trim() ? 0.5 : 1 }}
          >
            {signing === "tenant" ? "Saving…" : "Submit Tenant Signature"}
          </button>
          <p style={{ fontSize: 14, color: TEXT_MUT, marginTop: 8 }}>Each co-tenant signs the same way, one at a time, on this same screen.</p>
        </div>
      </Card>

      {error && <p style={{ color: ACCENT, fontSize: 16, marginBottom: 12 }}>{error}</p>}

      <button
        onClick={finish}
        disabled={finishing || !inspectorSigned || tenantSigned.length === 0}
        style={{ ...bigButton(ACCENT), width: "100%", opacity: !inspectorSigned || tenantSigned.length === 0 ? 0.5 : 1 }}
      >
        {finishing ? "Generating & Sending…" : "Finish Move-In & Send"}
      </button>
    </div>
  );
}

function SummaryRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderTop: `1px solid ${BORDER}` }}>
      <span style={{ fontSize: 16, color: TEXT_SEC }}>{label}</span>
      <span style={{ fontSize: 16, fontWeight: 700, color: warn ? AMBER : TEXT }}>{value}</span>
    </div>
  );
}

// ── Step 6: Done ─────────────────────────────────────────────────────────
function DoneStep({ state, campaignId }: { state: State; campaignId: string }) {
  return (
    <Card>
      <div style={{ textAlign: "center", padding: "20px 0" }}>
        <p style={{ fontSize: 40, margin: "0 0 12px" }}>✅</p>
        <SectionTitle>Move-In Complete</SectionTitle>
        <p style={{ fontSize: 16, color: TEXT_SEC, marginBottom: 20 }}>The owner and tenant each got an email with their report link. The tenant has 7 days to add comments or photos.</p>
        {state.session.owner_token && (
          <a href={`/inspection/${state.session.owner_token}`} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: 10, color: NAVY, fontWeight: 700, textDecoration: "none" }}>
            Open the Online Report →
          </a>
        )}
        {state.documents.map((d) => d && (
          <a key={d.id} href={d.file_url} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginBottom: 10, color: ACCENT, fontWeight: 700, textDecoration: "none" }}>
            {d.doc_type === "inspection_report" ? "View Inspection Report" : "View Welcome Guide"} →
          </a>
        ))}
        <Link href={`/admin/move-in-coordinator`} style={{ display: "inline-block", marginTop: 16, ...bigButton(NAVY), textDecoration: "none" }}>
          Back to move-ins
        </Link>
      </div>
    </Card>
  );
}

// ── Shared ────────────────────────────────────────────────────────────────
function Card({ children }: { children: React.ReactNode }) {
  return <div style={{ backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 16, padding: 28, marginBottom: 20 }}>{children}</div>;
}
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 22, fontWeight: 700, color: TEXT, margin: "0 0 6px" }}>{children}</p>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ fontSize: 15, fontWeight: 700, color: TEXT_MUT, textTransform: "uppercase", letterSpacing: 0.4, margin: "0 0 8px" }}>{label}</p>
      {children}
    </div>
  );
}
const smallGhostButton: React.CSSProperties = { fontSize: 15, fontWeight: 700, color: NAVY, background: "none", border: `1px solid ${BORDER}`, borderRadius: 10, padding: "12px 16px", minHeight: 48, cursor: "pointer", whiteSpace: "nowrap" };
