"use client";
// The admin frame: a calm sidebar with every page one click away, a slim top bar with
// where-you-are and search, and a ⌘K jump box. Light and warm on purpose (easy on the eyes).
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LEASING_DESTINATIONS, OPERATIONS_DESTINATIONS, PROPERTY_MGMT_DESTINATIONS, SECTION_META, type AdminDestination } from "@/lib/admin-nav";

const GROUPS: { key: keyof typeof SECTION_META; items: AdminDestination[] }[] = [
  { key: "leasing", items: LEASING_DESTINATIONS },
  { key: "property-management", items: PROPERTY_MGMT_DESTINATIONS },
  { key: "operations", items: OPERATIONS_DESTINATIONS },
];
const ALL = GROUPS.flatMap((g) => g.items.map((d) => ({ ...d, group: SECTION_META[g.key].label })));
const ACTIONS = [
  { href: "/admin/properties/new", name: "Add a property", icon: "add_home", group: "Do something" },
  { href: "/admin/fieldops", name: "Book a viewing", icon: "event", group: "Do something" },
  { href: "/admin/viewing-requests", name: "Call viewing requests", icon: "call", group: "Do something" },
];
const HIDE_ON = ["/admin/login"];

function activeHref(pathname: string): string | null {
  const hit = [...ALL, { href: "/admin" }].filter((d) => pathname === d.href || (d.href !== "/admin" && pathname.startsWith(d.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return hit?.href ?? (pathname.startsWith("/admin/hub/") ? pathname : null);
}

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const hidden = HIDE_ON.some((p) => pathname === p || pathname.startsWith(p + "/"));

  useEffect(() => {
    if (hidden) return;
    fetch("/api/admin/home").then((r) => (r.ok ? r.json() : null)).then((d) => d?.badges && setBadges(d.badges)).catch(() => {});
  }, [hidden, pathname]);

  useEffect(() => { const t = setTimeout(() => setDrawer(false), 0); return () => clearTimeout(t); }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); }
      if (e.key === "/" && !palette && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "") && !(e.target as HTMLElement)?.isContentEditable) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [palette]);

  const logout = useCallback(async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  }, [router]);

  if (hidden) return <>{children}</>;

  const active = activeHref(pathname);
  const current = ALL.find((d) => d.href === active);

  return (
    <div className="adm-shell">
      <style>{CSS}</style>
      <aside className={`adm-side ${drawer ? "open" : ""}`} aria-label="Admin menu">
        <div className="adm-brand">
          <Link href="/admin" className="adm-logo">Prospera</Link>
          <button className="adm-x" onClick={() => setDrawer(false)} aria-label="Close menu"><span className="material-symbols-outlined">close</span></button>
        </div>
        <button className="adm-search" onClick={() => setPalette(true)}>
          <span className="material-symbols-outlined">search</span>
          <span>Jump to…</span>
          <kbd>⌘K</kbd>
        </button>
        <nav className="adm-nav">
          <Link href="/admin" className={`adm-link ${pathname === "/admin" ? "on" : ""}`}>
            <span className="material-symbols-outlined">space_dashboard</span><span className="adm-name">Home</span>
          </Link>
          {GROUPS.map((g) => (
            <div key={g.key} className="adm-group">
              <Link href={SECTION_META[g.key].href} className="adm-group-title">{SECTION_META[g.key].label}</Link>
              {g.items.map((d) => {
                const n = badges[d.href] ?? 0;
                return (
                  <Link key={d.href} href={d.href} className={`adm-link ${active === d.href ? "on" : ""}`}>
                    <span className="material-symbols-outlined">{d.icon}</span>
                    <span className="adm-name">{d.name}</span>
                    {n > 0 && <span className="adm-badge">{n > 99 ? "99+" : n}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="adm-foot">
          <a href="/" target="_blank" rel="noreferrer" className="adm-link small"><span className="material-symbols-outlined">open_in_new</span><span className="adm-name">Live website</span></a>
          <button onClick={logout} className="adm-link small"><span className="material-symbols-outlined">logout</span><span className="adm-name">Sign out</span></button>
        </div>
      </aside>
      {drawer && <div className="adm-scrim" onClick={() => setDrawer(false)} />}

      <div className="adm-body">
        <header className="adm-top">
          <button className="adm-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><span className="material-symbols-outlined">menu</span></button>
          <div className="adm-crumbs">
            {current ? (<><span className="adm-crumb-group">{current.group}</span><span className="adm-sep">/</span><span className="adm-crumb">{current.name}</span></>)
              : <span className="adm-crumb">{pathname === "/admin" ? "Home" : pathname.startsWith("/admin/hub/") ? Object.values(SECTION_META).find((s) => s.href === pathname)?.label ?? "Admin" : "Admin"}</span>}
          </div>
          <button className="adm-top-search" onClick={() => setPalette(true)} aria-label="Search">
            <span className="material-symbols-outlined">search</span><span className="label">Search</span><kbd>⌘K</kbd>
          </button>
        </header>
        <main className="adm-main">{children}</main>
      </div>

      {palette && <Palette onClose={() => setPalette(false)} onGo={(href) => { setPalette(false); router.push(href); }} badges={badges} />}
    </div>
  );
}

function Palette({ onClose, onGo, badges }: { onClose: () => void; onGo: (href: string) => void; badges: Record<string, number> }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const items = useMemo(() => {
    const all = [...ALL, ...ACTIONS, { href: "/admin", name: "Home", icon: "space_dashboard", group: "Pages" }];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((d) => words.every((w) => `${d.name} ${d.group}`.toLowerCase().includes(w))).slice(0, 12);
  }, [q]);
  const pick = Math.min(i, Math.max(items.length - 1, 0));
  return (
    <div className="adm-pal-wrap" onMouseDown={onClose}>
      <div className="adm-pal" role="dialog" aria-label="Jump to a page" onMouseDown={(e) => e.stopPropagation()}>
        <div className="adm-pal-in">
          <span className="material-symbols-outlined">search</span>
          <input ref={input} value={q} placeholder="Type a page, like tenants or showings" onChange={(e) => { setQ(e.target.value); setI(0); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, items.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
              if (e.key === "Enter" && items[pick]) onGo(items[pick].href);
            }} />
          <kbd>Esc</kbd>
        </div>
        <div className="adm-pal-list">
          {items.length === 0 && <div className="adm-pal-empty">Nothing matches “{q}”.</div>}
          {items.map((d, n) => (
            <button key={`${d.group}-${d.href}-${d.name}`} className={`adm-pal-item ${n === pick ? "on" : ""}`} onMouseEnter={() => setI(n)} onClick={() => onGo(d.href)}>
              <span className="material-symbols-outlined">{d.icon}</span>
              <span className="adm-pal-name">{d.name}</span>
              {(badges[d.href] ?? 0) > 0 && <span className="adm-badge">{badges[d.href]}</span>}
              <span className="adm-pal-group">{d.group}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const CSS = `
.adm-shell{--side:260px;--navy:#1F2F3A;--ink:#222;--muted:#6B6F73;--faint:#9A9EA2;--line:#E8E3DB;--bg:#F7F5F2;--hover:rgba(31,47,58,.05);--on:rgba(31,47,58,.08);min-height:100vh;background:var(--bg)}
.adm-side{position:fixed;inset:0 auto 0 0;width:var(--side);background:#FCFBF9;border-right:1px solid var(--line);display:flex;flex-direction:column;z-index:60;transition:transform .22s cubic-bezier(.2,.8,.2,1)}
.adm-brand{display:flex;align-items:center;justify-content:space-between;padding:20px 20px 14px}
.adm-logo{font-size:18px;font-weight:700;color:var(--navy);letter-spacing:-.02em;text-decoration:none}
.adm-x,.adm-burger{display:none;border:0;background:none;cursor:pointer;color:var(--navy);padding:6px;border-radius:8px}
.adm-search{margin:0 14px 10px;display:flex;align-items:center;gap:8px;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--faint);font:inherit;font-size:14px;cursor:pointer;transition:border-color .15s}
.adm-search:hover{border-color:#D3CCC1}
.adm-search .material-symbols-outlined{font-size:18px}
.adm-search span:nth-child(2){flex:1;text-align:left}
kbd{font:inherit;font-size:11px;font-weight:600;color:var(--faint);border:1px solid var(--line);border-radius:6px;padding:1px 6px;background:#FBFAF8}
.adm-nav{flex:1;overflow-y:auto;padding:4px 10px 12px}
.adm-group{margin-top:18px}
.adm-group-title{display:block;padding:4px 12px 6px;font-size:12px;font-weight:600;color:var(--faint);text-decoration:none;letter-spacing:.02em}
.adm-group-title:hover{color:var(--navy)}
.adm-link{display:flex;align-items:center;gap:11px;width:100%;box-sizing:border-box;padding:8px 12px;margin:1px 0;border-radius:9px;color:#3B4248;text-decoration:none;font:inherit;font-size:14.5px;font-weight:500;border:0;background:none;cursor:pointer;text-align:left;transition:background .12s,color .12s}
.adm-link .material-symbols-outlined{font-size:20px;color:#7B8287;font-variation-settings:'wght' 350}
.adm-link:hover{background:var(--hover);color:var(--navy)}
.adm-link.on{background:var(--on);color:var(--navy);font-weight:600}
.adm-link.on .material-symbols-outlined{color:var(--navy);font-variation-settings:'wght' 500,'FILL' 1}
.adm-link.small{font-size:13.5px;color:var(--muted)}
.adm-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.adm-badge{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--navy);color:#fff;font-size:11.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums;box-sizing:border-box}
.adm-foot{border-top:1px solid var(--line);padding:10px}
.adm-body{margin-left:var(--side);min-width:0}
.adm-top{position:sticky;top:0;z-index:40;height:56px;display:flex;align-items:center;gap:12px;padding:0 28px;background:rgba(247,245,242,.86);backdrop-filter:saturate(1.4) blur(10px);-webkit-backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--line)}
.adm-crumbs{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font-size:14px;white-space:nowrap;overflow:hidden}
.adm-crumb-group{color:var(--faint)}
.adm-sep{color:#CFC8BD}
.adm-crumb{color:var(--navy);font-weight:600;overflow:hidden;text-overflow:ellipsis}
.adm-top-search{display:none;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;border-radius:9px;padding:6px 10px;color:var(--muted);font:inherit;font-size:13px;cursor:pointer}
.adm-top-search .material-symbols-outlined{font-size:18px}
.adm-main{min-width:0}
.adm-scrim{position:fixed;inset:0;background:rgba(31,47,58,.28);z-index:55}
.adm-pal-wrap{position:fixed;inset:0;z-index:80;background:rgba(31,47,58,.22);display:flex;justify-content:center;align-items:flex-start;padding:12vh 16px 16px}
.adm-pal{width:100%;max-width:560px;background:#fff;border-radius:16px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 24px 60px rgba(31,47,58,.22);overflow:hidden;animation:admIn .14s ease-out}
@keyframes admIn{from{opacity:0;transform:translateY(6px) scale(.99)}to{opacity:1;transform:none}}
.adm-pal-in{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line);color:var(--faint)}
.adm-pal-in input{flex:1;border:0;outline:0;font:inherit;font-size:16px;color:var(--ink);background:none}
.adm-pal-list{max-height:min(420px,60vh);overflow-y:auto;padding:6px}
.adm-pal-item{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:0;background:none;border-radius:10px;font:inherit;font-size:15px;color:var(--ink);cursor:pointer;text-align:left}
.adm-pal-item .material-symbols-outlined{font-size:20px;color:#7B8287}
.adm-pal-item.on{background:var(--on)}
.adm-pal-name{flex:1}
.adm-pal-group{font-size:12.5px;color:var(--faint)}
.adm-pal-empty{padding:22px;text-align:center;color:var(--faint);font-size:14px}
.adm-main :focus-visible,.adm-shell button:focus-visible,.adm-shell a:focus-visible{outline:2px solid rgba(31,47,58,.45);outline-offset:2px;border-radius:8px}
.adm-main .adm-btn{transition:filter .12s,background .12s,border-color .12s,transform .06s}
.adm-main .adm-btn:not(:disabled):hover{filter:brightness(.97)}
.adm-main .adm-btn:not(:disabled):active{transform:scale(.98)}
@media (max-width:1023px){
  .adm-side{transform:translateX(-100%);box-shadow:0 0 40px rgba(31,47,58,.18)}
  .adm-side.open{transform:none}
  .adm-x,.adm-burger{display:inline-flex}
  .adm-body{margin-left:0}
  .adm-top{padding:0 14px}
  .adm-top-search{display:inline-flex}
}
@media (max-width:520px){.adm-top-search .label,.adm-top-search kbd{display:none}}
@media (prefers-reduced-motion:reduce){.adm-side,.adm-pal{transition:none;animation:none}}
`;
