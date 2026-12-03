import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" }, // camera: move-in inspection photos
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://connect.facebook.net https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://googleads.g.doubleclick.net https://www.google-analytics.com https://ssl.google-analytics.com https://*.beehiiv.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com https://*.beehiiv.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://picsum.photos https://images.unsplash.com https://res.cloudinary.com https://lh3.googleusercontent.com https://www.facebook.com https://hwaroazxbzgmjjasgtdb.supabase.co https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com https://unpkg.com https://www.googletagmanager.com https://googleads.g.doubleclick.net https://www.google.com https://www.googleadservices.com https://www.google-analytics.com https://*.beehiiv.com",
      "connect-src 'self' https://*.supabase.co https://api.anthropic.com https://api.resend.com https://www.facebook.com https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://*.google-analytics.com https://region1.google-analytics.com https://*.beehiiv.com",
      "frame-src 'self' https://www.google.com https://maps.google.com https://*.beehiiv.com",
      "frame-ancestors 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "hwaroazxbzgmjjasgtdb.supabase.co" },
    ],
  },
  compress: true,
  // Bundle PDF files into the serverless function so fs.readFile works on Vercel
  outputFileTracingIncludes: {
    "/api/forms/n4": ["./public/forms/**"],
  },
  async redirects() {
    return [
      // Old WordPress URLs → current pages
      { source: "/all-listings-page", destination: "/listings", permanent: true },
      { source: "/all-listings-page/", destination: "/listings", permanent: true },
      { source: "/become-a-plus-tenant", destination: "/tenants", permanent: true },
      { source: "/become-a-plus-tenant/", destination: "/tenants", permanent: true },
      { source: "/category/blog-posts", destination: "/blog", permanent: true },
      { source: "/category/blog-posts/", destination: "/blog", permanent: true },
      { source: "/author/:slug", destination: "/about", permanent: true },
      { source: "/author/:slug/", destination: "/about", permanent: true },
      { source: "/property/:slug", destination: "/listings", permanent: true },
      { source: "/property/:slug/", destination: "/listings", permanent: true },
      { source: "/for-landlords", destination: "/landlords", permanent: true },
      { source: "/for-landlords/", destination: "/landlords", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
