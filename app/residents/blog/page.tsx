import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getRenterPosts, type PostMeta } from "@/lib/blog";
import { C, PageHead } from "../_components/shared";
import { PostCard, fmtDate } from "../_components/PostCard";

export const metadata: Metadata = {
  title: { absolute: "Renter blog | Prospera for Renters" },
  description: "Plain-language help for renters in London, St. Thomas and Strathroy, Ontario: finding a place, your rights, moving and money.",
  alternates: { canonical: "https://residents.prosperaproperties.co/blog", types: { "application/rss+xml": "https://residents.prosperaproperties.co/blog/feed" } },
};

const PER_PAGE = 12;

function qs(p: Record<string, string | undefined>) {
  const u = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return u ? `/blog?${u}` : "/blog";
}

export default async function BlogIndex({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const all = getRenterPosts();
  const categories = [...new Set(all.map((p) => p.category).filter(Boolean))].sort();
  const q = (sp.q ?? "").trim().toLowerCase();
  const cat = sp.category && categories.includes(sp.category) ? sp.category : undefined;

  const filtered = all.filter((p) =>
    (!cat || p.category === cat) &&
    (!q || `${p.title} ${p.excerpt} ${p.category}`.toLowerCase().includes(q)));
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const browsing = !q && !cat && page === 1;
  const featured = browsing ? shown[0] : undefined;
  const rest = browsing ? shown.slice(1) : shown;

  return (
    <>
      <PageHead title="The renter blog" sub="Straight answers for renters in Ontario. Finding a place, knowing your rights, moving, and making the money work." />

      <section className="px-5 sm:px-8 py-10 sm:py-14">
        <div className="max-w-6xl mx-auto">
          {/* Search + categories */}
          <form action="/blog" method="get" className="flex gap-2 mb-5 max-w-xl" role="search">
            {cat && <input type="hidden" name="category" value={cat} />}
            <label htmlFor="blog-q" className="sr-only">Search the blog</label>
            <input id="blog-q" name="q" defaultValue={sp.q ?? ""} placeholder="Search articles…"
              className="flex-1 rounded-lg border px-4 py-3 text-base bg-white" style={{ borderColor: C.border }} />
            <button type="submit" className="px-5 py-3 rounded-lg text-base font-semibold" style={{ backgroundColor: C.navy, color: "#FAF8F5" }}>Search</button>
          </form>
          <nav className="flex gap-2 overflow-x-auto pb-2 mb-8" aria-label="Categories">
            {[undefined, ...categories].map((c) => {
              const on = c === cat;
              return (
                <Link key={c ?? "all"} href={qs({ category: c, q: sp.q })}
                  className="shrink-0 px-4 py-2 rounded-full text-sm font-semibold border"
                  style={{ backgroundColor: on ? C.navy : "#FFFFFF", color: on ? "#FAF8F5" : C.sec, borderColor: on ? C.navy : C.border }}
                  aria-current={on ? "page" : undefined}>
                  {c ?? "All"}
                </Link>
              );
            })}
          </nav>

          {filtered.length === 0 && (
            <p className="text-lg py-10 text-center" style={{ color: C.sec }}>
              Nothing matches that yet. <Link href="/blog" className="underline font-semibold">See every article</Link>
            </p>
          )}

          {featured && <FeaturedPost p={featured} />}

          {rest.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((p) => <PostCard key={p.slug} p={p} />)}
            </div>
          )}

          {pages > 1 && (
            <nav className="flex items-center justify-center gap-3 mt-12" aria-label="Pages">
              {page > 1 && <Link href={qs({ category: cat, q: sp.q, page: String(page - 1) })} className="px-5 py-3 rounded-lg border font-semibold bg-white" style={{ borderColor: C.border, color: C.navy }}>← Newer</Link>}
              <span className="text-sm" style={{ color: C.muted }}>Page {page} of {pages}</span>
              {page < pages && <Link href={qs({ category: cat, q: sp.q, page: String(page + 1) })} className="px-5 py-3 rounded-lg border font-semibold bg-white" style={{ borderColor: C.border, color: C.navy }}>Older →</Link>}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}

function FeaturedPost({ p }: { p: PostMeta }) {
  return (
    <Link href={`/blog/${p.slug}`} className="group grid md:grid-cols-2 gap-0 rounded-2xl overflow-hidden border bg-white mb-10" style={{ borderColor: C.border }}>
      <div className="relative h-56 md:h-full min-h-[16rem] bg-[#E8E3DC]">
        {p.featuredImage && <Image src={p.featuredImage} alt="" fill priority className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />}
      </div>
      <div className="p-7 sm:p-10 flex flex-col justify-center">
        <p className="text-sm font-semibold mb-2" style={{ color: C.burgundy }}>Latest · {p.category}</p>
        <h2 className="text-2xl sm:text-3xl font-bold leading-tight mb-3 group-hover:underline underline-offset-4" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>{p.title}</h2>
        <p className="text-base mb-4" style={{ color: C.sec }}>{p.excerpt}</p>
        <p className="text-sm" style={{ color: C.muted }}>{fmtDate(p.date)} · {p.readTime}</p>
      </div>
    </Link>
  );
}
