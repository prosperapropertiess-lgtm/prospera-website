"use client";

// Listings: homes on the left, the selected home's numbers and actions on
// the right. Live homes show their leasing pipeline (views → approved, where
// to look, showing feedback). On a phone, tap a home to open it.

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Page, PageHeader, Tabs, Badge, Button, EmptyState, Loading, ErrorNote, C, money, titleCaseAddress } from "@/components/admin/kit";
import LeasingStats from "@/components/admin/LeasingStats";
import type { Pipeline, Health } from "@/lib/leasing-command";

interface Property {
  id: string;
  title: string;
  address: string;
  city: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  available: boolean;
  images: string[] | null;
  status: string;
  wizard_step: number | null;
}

type Filter = "all" | "published" | "rented" | "draft";
const HEALTH_DOT: Record<Health, string> = { problem: C.red, watch: C.amber, good: C.green };
const HEALTH_RANK: Record<Health, number> = { problem: 0, watch: 1, good: 2 };
const STATUS_RANK: Record<string, number> = { published: 0, draft: 1, rented: 2 };

export default function ListingsPage() {
  const [properties, setProperties] = useState<Property[] | null>(null);
  const [pipelines, setPipelines] = useState<Record<string, Pipeline>>({});
  const [totals, setTotals] = useState<{ potential_commission: number; needs_attention: number; live_homes: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/admin/properties/list")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setProperties(d ?? []))
      .catch(() => { setProperties([]); setError("Couldn't load listings. Refresh to try again."); });
  }, []);

  const loadPipelines = useCallback(() => {
    fetch("/api/admin/leasing/command").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d) return;
      setPipelines(Object.fromEntries((d.homes as Pipeline[]).map((h) => [h.property_id, h])));
      setTotals(d.totals);
    }).catch(() => {});
  }, []);
  useEffect(() => { loadPipelines(); }, [loadPipelines]);

  async function remove(p: Property) {
    if (!confirm(`Delete "${p.title || p.address}"? This can't be undone.`)) return;
    setBusy(p.id);
    const res = await fetch(`/api/admin/properties/${p.id}`, { method: "DELETE" });
    if (res.ok) { setProperties((prev) => prev?.filter((x) => x.id !== p.id) ?? null); setSelectedId(null); setMobileOpen(false); }
    else if (res.status === 401) setError("You've been signed out. Sign in again, then delete.");
    else setError("Couldn't delete that listing. Try again.");
    setBusy(null);
  }

  async function togglePublish(p: Property) {
    setBusy(p.id);
    const res = await fetch(`/api/admin/properties/${p.id}/publish`, { method: p.status === "published" ? "DELETE" : "POST" });
    if (res.ok) {
      const { status } = await res.json();
      setProperties((prev) => prev?.map((x) => (x.id === p.id ? { ...x, status } : x)) ?? null);
      loadPipelines();
    } else setError("Couldn't change that listing. Try again.");
    setBusy(null);
  }

  async function markRented(p: Property) {
    setBusy(p.id);
    const res = await fetch(`/api/admin/properties/${p.id}/rented`, { method: "POST" });
    if (res.ok) { setProperties((prev) => prev?.map((x) => (x.id === p.id ? { ...x, status: "rented" } : x)) ?? null); loadPipelines(); }
    else setError("Couldn't mark that listing rented. Try again.");
    setBusy(null);
  }

  // Archived homes were deleted but kept because they have applications or showings on file.
  const all = useMemo(() => (properties ?? []).filter((p) => p.status !== "archived"), [properties]);
  // Live homes first (problems at the top), then drafts, then rented.
  const shown = useMemo(() => (filter === "all" ? all : all.filter((p) => p.status === filter)).slice().sort((a, b) => {
    const s = (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3);
    if (s) return s;
    const ha = pipelines[a.id]?.health, hb = pipelines[b.id]?.health;
    return (ha ? HEALTH_RANK[ha] : 3) - (hb ? HEALTH_RANK[hb] : 3);
  }), [all, filter, pipelines]);

  const selected = shown.find((p) => p.id === selectedId) ?? shown[0] ?? null;

  return (
    <Page width={1320}>
      <style>{`
        .lp-wrap { display: grid; grid-template-columns: minmax(300px, 380px) minmax(0, 1fr); gap: 20px; align-items: start; }
        .lp-detail { position: sticky; top: 76px; }
        .lp-back { display: none; }
        @media (max-width: 899px) {
          .lp-wrap { grid-template-columns: 1fr; }
          .lp-detail { position: static; display: none; }
          .lp-wrap.open .lp-detail { display: block; }
          .lp-wrap.open .lp-list { display: none; }
          .lp-back { display: inline-flex; }
        }
      `}</style>
      <PageHeader
        title="Listings"
        subtitle={totals ? `${totals.live_homes} live · ${money(totals.potential_commission)} commission at stake${totals.needs_attention ? ` · ${totals.needs_attention} need attention` : ""}` : "Homes on the website, and drafts you haven't finished."}
        actions={<Button href="/admin/properties/new" variant="primary">+ Add a listing</Button>}
      />
      {error && <ErrorNote>{error}</ErrorNote>}

      {!properties ? <Loading /> : (
        <>
          <Tabs
            value={filter}
            onChange={(v) => { setFilter(v); setSelectedId(null); setMobileOpen(false); }}
            options={[
              { value: "all", label: "All", count: all.length },
              { value: "published", label: "Live", count: all.filter((p) => p.status === "published").length },
              { value: "rented", label: "Rented", count: all.filter((p) => p.status === "rented").length },
              { value: "draft", label: "Drafts", count: all.filter((p) => p.status === "draft").length },
            ]}
          />
          {shown.length === 0 ? (
            <EmptyState
              title={filter === "draft" ? "No drafts" : filter === "published" ? "Nothing live right now" : filter === "rented" ? "No rented homes yet" : "No listings yet"}
              action={filter === "all" ? <Button href="/admin/properties/new" variant="primary">+ Add a listing</Button> : undefined}
            />
          ) : (
            <div className={`lp-wrap${mobileOpen ? " open" : ""}`}>
              {/* Left: the homes */}
              <div className="lp-list" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {shown.map((p) => {
                  const pl = pipelines[p.id];
                  const on = selected?.id === p.id;
                  return (
                    <button key={p.id} type="button" onClick={() => { setSelectedId(p.id); setMobileOpen(true); }}
                      style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", width: "100%", padding: 10, borderRadius: 14, cursor: "pointer", fontFamily: "inherit",
                        background: on ? "#FFFFFF" : "transparent", border: `1.5px solid ${on ? C.navy : C.border}`, boxShadow: on ? "0 2px 8px rgba(0,0,0,0.06)" : "none", opacity: busy === p.id ? 0.6 : 1 }}>
                      {p.images?.[0]
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={p.images[0]} alt="" style={{ width: 64, height: 64, borderRadius: 10, objectFit: "cover", objectPosition: "top center", flexShrink: 0 }} />
                        : <span style={{ width: 64, height: 64, borderRadius: 10, background: C.greyBg, flexShrink: 0 }} />}
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleCaseAddress(p.address) || p.title || "Untitled"}</span>
                        <span style={{ display: "block", fontSize: 13, color: C.muted, marginTop: 2 }}>
                          {p.price ? `${money(p.price)}/mo` : "No rent set"}{p.bedrooms ? ` · ${p.bedrooms} bed` : ""}
                        </span>
                        <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, fontSize: 12, color: C.muted }}>
                          {p.status === "published" ? <Badge tone="green">Live</Badge> : p.status === "rented" ? <Badge tone="blue">Rented</Badge> : <Badge tone="amber">Draft</Badge>}
                          {pl && <>
                            <span style={{ width: 8, height: 8, borderRadius: 4, background: HEALTH_DOT[pl.health], flexShrink: 0 }} />
                            <span>{pl.days_on_market}d · {pl.funnel.inquiries} inq · {pl.funnel.applications} app</span>
                          </>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right: the selected home */}
              {selected && (
                <div className="lp-detail">
                  <Detail p={selected} pipeline={pipelines[selected.id]} busy={busy === selected.id}
                    onBack={() => setMobileOpen(false)} onSaved={loadPipelines}
                    onRented={() => markRented(selected)} onToggle={() => togglePublish(selected)} onDelete={() => remove(selected)} />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Page>
  );
}

function Detail({ p, pipeline, busy, onBack, onSaved, onRented, onToggle, onDelete }: {
  p: Property; pipeline?: Pipeline; busy: boolean;
  onBack: () => void; onSaved: () => void; onRented: () => void; onToggle: () => void; onDelete: () => void;
}) {
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 16, overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
      <div style={{ display: "flex", gap: 18, padding: 18, alignItems: "flex-start", flexWrap: "wrap" }}>
        <button type="button" className="lp-back" onClick={onBack} style={{ background: "none", border: "none", color: C.muted, fontSize: 15, cursor: "pointer", padding: "4px 0", width: "100%", fontFamily: "inherit" }}>← All homes</button>
        <Link href={`/admin/properties/${p.id}`} style={{ flexShrink: 0 }}>
          {p.images?.[0]
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.images[0]} alt="" style={{ width: 150, height: 150, borderRadius: 12, objectFit: "cover", objectPosition: "top center", display: "block" }} />
            : <div style={{ width: 150, height: 150, borderRadius: 12, background: C.greyBg, display: "flex", alignItems: "center", justifyContent: "center", color: C.faint, fontSize: 13 }}>No photos yet</div>}
        </Link>
        <div style={{ flex: 1, minWidth: 220 }}>
          {p.status === "published" ? <Badge tone="green">Live</Badge> : p.status === "rented" ? <Badge tone="blue">Rented</Badge> : <Badge tone="amber">Draft</Badge>}
          <Link href={`/admin/properties/${p.id}`} style={{ display: "block", fontSize: 21, fontWeight: 700, color: C.text, textDecoration: "none", margin: "8px 0 2px" }}>
            {titleCaseAddress(p.address)}{p.city ? `, ${p.city}` : ""}
          </Link>
          <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>{p.title}</p>
          <p style={{ fontSize: 15, color: C.text, margin: "6px 0 0" }}>
            <strong style={{ fontSize: 18, color: C.navy }}>{p.price ? money(p.price) : "No rent set"}</strong>{p.price ? <span style={{ color: C.muted }}> /mo</span> : null}
            <span style={{ color: C.muted }}>{[p.bedrooms ? ` · ${p.bedrooms} bed` : "", p.bathrooms ? ` · ${p.bathrooms} bath` : ""].join("")}</span>
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
            <Button href={`/admin/properties/${p.id}`} size="sm">Edit</Button>
            <Button href={`/admin/properties/${p.id}/brief`} size="sm">Brief</Button>
            {p.status === "published" && <Button size="sm" onClick={onRented} disabled={busy}>Mark rented</Button>}
            <Button size="sm" onClick={onToggle} disabled={busy}>{p.status === "published" ? "Take down" : p.status === "rented" ? "Relist" : "Publish"}</Button>
            <button type="button" onClick={onDelete} disabled={busy} style={{ marginLeft: "auto", background: "none", border: "none", color: C.red, fontSize: 14, fontWeight: 600, cursor: "pointer", padding: "6px 4px", fontFamily: "inherit" }}>Delete</button>
          </div>
        </div>
      </div>
      <div style={{ padding: "0 18px 18px" }}>
        {pipeline
          ? <LeasingStats p={pipeline} onSaved={onSaved} />
          : <p style={{ fontSize: 15, color: C.muted, margin: 0, padding: "14px 16px", background: C.bg, borderRadius: 12 }}>
              {p.status === "draft" ? "Leasing numbers start once this home is live." : p.status === "rented" ? "Rented. Leasing numbers show for live homes." : "Loading numbers…"}
            </p>}
      </div>
    </div>
  );
}
