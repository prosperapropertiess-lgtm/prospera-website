import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { isLandlordPost } from "./blog-audience";

const BLOG_DIR = path.join(process.cwd(), "content/blog");

export interface PostMeta {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  readTime: string;
  featuredImage?: string;
  /** Post-specific Almost Passive newsletter hook — see components/blog/AlmostPassiveSignup.tsx */
  newsletterHook?: string;
  /** "renters" puts a post on residents.prosperaproperties.co/blog. See lib/blog-audience.ts. */
  audience?: string;
  author?: string;
}

export interface Post extends PostMeta {
  content: string;
}

export function getAllPosts(): PostMeta[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith(".md"));
  const posts = files.map((filename) => {
    const slug = filename.replace(/\.md$/, "");
    const raw = fs.readFileSync(path.join(BLOG_DIR, filename), "utf8");
    const { data } = matter(raw);
    return { slug, ...data } as PostMeta;
  });
  return posts.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): Post | null {
  const filePath = path.join(BLOG_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(raw);
  return { slug, content, ...data } as Post;
}

export function getPostsByCategory(category: string): PostMeta[] {
  return getAllPosts().filter((p) => p.category === category);
}

/** Posts written for landlords, newest first. Shown on www.prosperaproperties.co/blog. */
export function getLandlordPosts(): PostMeta[] {
  return getAllPosts().filter((p) => isLandlordPost(p.category, p.slug, p.audience));
}

/** Posts written for renters, newest first. Shown on the renter site's blog. */
export function getRenterPosts(): PostMeta[] {
  return getAllPosts().filter((p) => !isLandlordPost(p.category, p.slug, p.audience));
}
