"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { SECTION_META } from "@/lib/admin-nav";

const NAVY = "#1F2F3A";
const ACCENT = "#8B2030";

interface LiveSignals {
  leadsWaiting: number | null;
  maintenanceOpen: number | null;
}

export default function AdminHome() {
  const today = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const [live, setLive] = useState<LiveSignals>({ leadsWaiting: null, maintenanceOpen: null });

  useEffect(() => {
    fetch("/api/admin/home").then((r) => r.json()).then((d) => {
      setLive({
        leadsWaiting: typeof d?.applicationsWaiting === "number" ? d.applicationsWaiting : null,
        maintenanceOpen: typeof d?.openRepairs === "number" ? d.openRepairs : null,
      });
    }).catch(() => {});
  }, []);

  const cards = [
    {
      ...SECTION_META.leasing,
      signal: live.leadsWaiting !== null && live.leadsWaiting > 0 ? `${live.leadsWaiting} application${live.leadsWaiting === 1 ? "" : "s"} to review` : null,
      alert: (live.leadsWaiting ?? 0) > 0,
    },
    { ...SECTION_META.operations, signal: null, alert: false },
    {
      ...SECTION_META["property-management"],
      signal: live.maintenanceOpen !== null && live.maintenanceOpen > 0 ? `${live.maintenanceOpen} maintenance request${live.maintenanceOpen === 1 ? "" : "s"} open` : null,
      alert: (live.maintenanceOpen ?? 0) > 0,
    },
  ];

  return (
    <div style={{ minHeight: "calc(100vh - 60px)", backgroundColor: "#F7F5F2", fontFamily: "var(--font-poppins, sans-serif)" }}>
      <div className="!px-4 !pt-7 sm:!px-6 sm:!pt-12" style={{ maxWidth: 1100, margin: "0 auto", padding: "48px 24px 60px" }}>
        <div className="!mb-6 sm:!mb-10" style={{ marginBottom: 40 }}>
          <h1 className="!text-[24px] sm:!text-[30px]" style={{ fontSize: 30, fontWeight: 700, color: NAVY, margin: 0, letterSpacing: "-0.02em" }}>Good day</h1>
          <p style={{ fontSize: 15, color: "#666666", margin: "5px 0 0" }}>{today}</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-6 sm:[grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
          {cards.map((card) => (
            <HomeCard key={card.href} {...card} />
          ))}
        </div>

        <div style={{ marginTop: 32, textAlign: "center" }}>
          <Link href="/admin/properties/new" style={{ fontSize: 13, color: "#8B2030", fontWeight: 600, textDecoration: "none" }}>
            + Add a Property
          </Link>
        </div>
      </div>
    </div>
  );
}

function HomeCard({ href, label, icon, description, signal, alert }: {
  href: string; label: string; icon: string; description: string; signal: string | null; alert: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <Link
      href={href}
      style={{ textDecoration: "none", display: "block", height: "100%" }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative aspect-square sm:aspect-auto sm:min-h-[300px] !p-2.5 sm:!px-9 sm:!py-12 !rounded-[18px] sm:!rounded-[28px] !border-[1.5px] sm:!border-2" style={{
        backgroundColor: "#FFFFFF",
        border: `2px solid ${hovered ? NAVY : "#E0DBD4"}`,
        borderRadius: 28,
        padding: "48px 36px",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        justifyContent: "center",
        boxShadow: hovered ? "0 20px 44px rgba(31,47,58,0.14)" : "0 2px 10px rgba(0,0,0,0.04)",
        transition: "box-shadow 0.28s ease, border-color 0.2s ease",
        cursor: "pointer",
      }}>
        <div className="!w-10 !h-10 sm:!w-[76px] sm:!h-[76px] !mb-2 sm:!mb-[22px]" style={{
          width: 76, height: 76, borderRadius: "50%",
          display: "flex", alignItems: "center", justifyContent: "center",
          backgroundColor: hovered ? "rgba(139,32,48,0.10)" : "rgba(31,47,58,0.06)",
          marginBottom: 22,
          transform: hovered ? "scale(1.08)" : "scale(1)",
          transition: "background-color 0.25s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        }}>
          <span className="material-symbols-outlined !text-[22px] sm:!text-[38px]" style={{ fontSize: 38, color: hovered ? ACCENT : NAVY, transition: "color 0.25s ease" }}>
            {icon}
          </span>
        </div>

        <h2 className="!text-[13px] sm:!text-[26px] !leading-tight sm:!mb-2.5 !mb-0" style={{ fontSize: 26, fontWeight: 700, color: NAVY, margin: "0 0 10px", letterSpacing: "-0.01em" }}>
          {label}
        </h2>
        <p className="hidden sm:block" style={{ fontSize: 14, color: "#666666", margin: 0, maxWidth: 260, lineHeight: 1.5 }}>
          {description}
        </p>

        {signal && alert && (
          <span className="sm:hidden absolute top-2 right-2 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center"
            style={{ backgroundColor: "#DC2626", color: "#FFFFFF" }} aria-label={signal}>
            {signal.match(/\d+/)?.[0]}
          </span>
        )}
        {signal && (
          <span className="hidden sm:inline-block" style={{
            marginTop: 20, padding: "7px 16px", borderRadius: 20, fontSize: 13, fontWeight: 600,
            backgroundColor: alert ? "rgba(220,38,38,0.09)" : "rgba(31,47,58,0.06)",
            color: alert ? "#DC2626" : "#666666",
          }}>
            {signal}
          </span>
        )}
      </div>
    </Link>
  );
}
