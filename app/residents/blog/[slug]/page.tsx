import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { getPost, getRenterPosts } from "@/lib/blog";
import { isLandlordPost } from "@/lib/blog-audience";
import { C } from "../../_components/shared";
import { PostCard, fmtDate } from "../../_components/PostCard";

export const revalidate = 3600;

interface Props { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return getRenterPosts().map((p) => ({ slug: p.slug }));
}

function renterPost(slug: string) {
  const post = getPost(slug);
  if (!post || isLandlordPost(post.category, slug, post.audience)) return null;
  return post;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = renterPost(slug);
  if (!post) return {};
  return {
    title: { absolute: `${post.title} | Prospera for Renters` },
    description: post.excerpt,
    // Posts also live on the main blog; one canonical keeps search engines from splitting them.
    alternates: { canonical: `https://www.prosperaproperties.co/blog/${slug}` },
    openGraph: { title: post.title, description: post.excerpt, images: post.featuredImage ? [post.featuredImage] : undefined, type: "article" },
  };
}

const slugify = (t: string) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function RenterPost({ params }: Props) {
  const { slug } = await params;
  const post = renterPost(slug);
  if (!post) notFound();

  const html = (await marked(post.content)).replace(/<h2>(.*?)<\/h2>/g, (_m, t: string) => `<h2 id="${slugify(t)}">${t}</h2>`);
  const headings = [...post.content.matchAll(/^##\s+(.+)$/gm)].map((m) => ({ text: m[1].replace(/[*_`]/g, ""), id: slugify(m[1].replace(/[*_`]/g, "")) }));
  const all = getRenterPosts().filter((p) => p.slug !== slug);
  const related = [...all.filter((p) => p.category === post.category), ...all.filter((p) => p.category !== post.category)].slice(0, 3);

  return (
    <article>
      <header className="px-5 sm:px-8 pt-10 pb-10 sm:pt-14" style={{ backgroundColor: C.navy }}>
        <div className="max-w-3xl mx-auto">
          <Link href="/blog" className="text-sm font-semibold" style={{ color: "rgba(250,248,245,0.7)" }}>← Renter blog</Link>
          <p className="text-sm font-semibold mt-6 mb-2" style={{ color: "rgba(250,248,245,0.7)" }}>{post.category}</p>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>{post.title}</h1>
          <p className="text-sm mt-4" style={{ color: "rgba(250,248,245,0.65)" }}>{fmtDate(post.date)} · {post.readTime} · {post.author ?? "Prospera Properties"}</p>
        </div>
      </header>

      {post.featuredImage && (
        <div className="max-w-4xl mx-auto px-5 sm:px-8 -mb-2 mt-8">
          <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-[#E8E3DC]">
            <Image src={post.featuredImage} alt="" fill priority className="object-cover" sizes="(max-width: 896px) 100vw, 896px" />
          </div>
        </div>
      )}

      <div className="px-5 sm:px-8 py-10">
        <div className="max-w-3xl mx-auto">
          {headings.length > 2 && (
            <nav className="rounded-xl border bg-white p-5 mb-8" style={{ borderColor: C.border }} aria-label="In this article">
              <p className="text-sm font-bold mb-2" style={{ color: C.navy }}>In this article</p>
              <ul className="space-y-1.5">
                {headings.map((h) => <li key={h.id}><a href={`#${h.id}`} className="text-base underline-offset-4 hover:underline" style={{ color: C.sec }}>{h.text}</a></li>)}
              </ul>
            </nav>
          )}

          <div className="renter-prose" dangerouslySetInnerHTML={{ __html: html }} />

          <aside className="mt-12 rounded-2xl p-7 sm:p-9 text-center" style={{ backgroundColor: C.navy }}>
            <p className="text-2xl font-bold mb-2" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Looking for a place?</p>
            <p className="text-base mb-6" style={{ color: "rgba(250,248,245,0.75)" }}>See what&apos;s available now, or text us a question. You&apos;ll hear back in 5 minutes.</p>
            <Link href="/homes" className="inline-block px-7 py-3.5 rounded-xl text-base font-semibold" style={{ backgroundColor: C.burgundy, color: "#FAF8F5" }}>See available homes</Link>
          </aside>
        </div>
      </div>

      {related.length > 0 && (
        <section className="px-5 sm:px-8 pb-16">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-bold mb-6" style={{ color: C.navy, fontFamily: "var(--font-cormorant)" }}>Keep reading</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => <PostCard key={p.slug} p={p} />)}
            </div>
          </div>
        </section>
      )}

      <style>{`
        .renter-prose { font-size: 18px; line-height: 1.75; color: #222; }
        .renter-prose h2 { font-family: var(--font-cormorant); font-size: 1.75rem; font-weight: 700; color: #1F2F3A; margin: 2.2em 0 .6em; line-height: 1.25; scroll-margin-top: 80px; }
        .renter-prose h3 { font-size: 1.25rem; font-weight: 700; color: #1F2F3A; margin: 1.8em 0 .5em; }
        .renter-prose p { margin: 0 0 1.15em; }
        .renter-prose ul, .renter-prose ol { margin: 0 0 1.2em 1.4em; }
        .renter-prose ul { list-style: disc; } .renter-prose ol { list-style: decimal; }
        .renter-prose li { margin: .35em 0; }
        .renter-prose a { color: #8B2030; text-decoration: underline; text-underline-offset: 3px; }
        .renter-prose strong { color: #1F2F3A; }
        .renter-prose blockquote { border-left: 4px solid #D8D2C8; padding: .2em 0 .2em 1em; color: #333; margin: 1.4em 0; }
        .renter-prose table { width: 100%; border-collapse: collapse; margin: 1.4em 0; font-size: 16px; display: block; overflow-x: auto; }
        .renter-prose th, .renter-prose td { border: 1px solid #D8D2C8; padding: .55em .75em; text-align: left; }
        .renter-prose th { background: #F0EDE8; }
        .renter-prose img { border-radius: 12px; margin: 1.4em 0; }
      `}</style>
    </article>
  );
}
