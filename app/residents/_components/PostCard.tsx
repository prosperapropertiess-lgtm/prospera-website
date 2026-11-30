import Image from "next/image";
import Link from "next/link";
import type { PostMeta } from "@/lib/blog";
import { C } from "./shared";

export const fmtDate = (d: string) => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function PostCard({ p }: { p: PostMeta }) {
  return (
    <Link href={`/blog/${p.slug}`} className="group flex flex-col rounded-xl overflow-hidden border bg-white" style={{ borderColor: C.border }}>
      <div className="relative h-44 bg-[#E8E3DC]">
        {p.featuredImage && <Image src={p.featuredImage} alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />}
      </div>
      <div className="p-5 flex flex-col flex-1">
        <p className="text-sm font-semibold mb-1.5" style={{ color: C.muted }}>{p.category}</p>
        <h3 className="text-lg font-bold leading-snug mb-2 group-hover:underline underline-offset-4" style={{ color: C.navy }}>{p.title}</h3>
        <p className="text-base mb-4 line-clamp-3" style={{ color: C.sec }}>{p.excerpt}</p>
        <p className="text-sm mt-auto" style={{ color: C.muted }}>{fmtDate(p.date)} · {p.readTime}</p>
      </div>
    </Link>
  );
}
