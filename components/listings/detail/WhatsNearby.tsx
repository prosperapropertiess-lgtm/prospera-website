import { travel, type Nearby, type NearbyCat } from "@/lib/nearby";

// "What's nearby": the real places that sell a location, nearest first.
// Data from OpenStreetMap, saved on the listing. Times are estimates.

const GROUPS: { title: string; cats: NearbyCat[]; max: number }[] = [
  { title: "Groceries and shopping", cats: ["groceries", "errands"], max: 5 },
  { title: "Coffee and quick food", cats: ["coffee", "fastfood"], max: 4 },
  { title: "Schools", cats: ["school"], max: 3 },
  { title: "Parks", cats: ["park"], max: 3 },
  { title: "Hospital and campus", cats: ["health", "campus"], max: 3 },
];

function headline(n: Nearby): string {
  const { schools, parks } = n.counts;
  const walk = (cat: NearbyCat) => n.places.filter((p) => p.cat === cat && p.km <= 1.2).sort((a, b) => a.km - b.km)[0];
  const parts = [schools >= 2 ? `${schools} schools` : null, parks >= 2 ? `${parks} parks` : null].filter(Boolean);
  if (parts.length) return `${parts.join(" and ")} within a 15-minute walk.`;
  const near = walk("groceries") ?? walk("coffee") ?? walk("park") ?? walk("school");
  if (near) return `${near.name} is a ${travel(near.km).label} away.`;
  const first = [...n.places].sort((a, b) => a.km - b.km)[0];
  return first ? `${first.name} is ${travel(first.km).label.replace("walk", "on foot").replace("drive", "by car")}.` : "Here's what's around this home.";
}

export default function WhatsNearby({ nearby }: { nearby: Nearby | null | undefined }) {
  if (!nearby?.places?.length) return null;
  const groups = GROUPS.map((g) => ({
    ...g,
    items: nearby.places.filter((p) => g.cats.includes(p.cat)).sort((a, b) => a.km - b.km).slice(0, g.max),
  })).filter((g) => g.items.length);
  if (!groups.length) return null;

  return (
    <div className="mb-6 sm:mb-8">
      <h3 className="text-xl sm:text-2xl font-bold mb-5" style={{ color: "#1F2F3A", fontFamily: "var(--font-dm-sans)" }}>{headline(nearby)}</h3>
      <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title} className="bg-white rounded-xl p-5" style={{ border: "1px solid #D8D2C8" }}>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "#666666" }}>{g.title}</p>
            <ul className="space-y-2.5">
              {g.items.map((p) => {
                const t = travel(p.km);
                return (
                  <li key={`${p.cat}-${p.name}`} className="flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="min-w-0 truncate" style={{ color: "#222222" }}>{p.name}</span>
                    <span className="shrink-0 font-semibold" style={{ color: t.mode === "walk" ? "#1F2F3A" : "#666666" }}>{t.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="text-xs mt-3" style={{ color: "#666666" }}>Places from OpenStreetMap. Times are estimates based on distance.</p>
    </div>
  );
}
