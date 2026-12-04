// Saugumo antraštės visiems puslapiams. CSP sąmoningai nededame: pirmiau reikia suderinti su Supabase, Paddle ir Cloudflare adresais.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Mikrofonas reikalingas balso įvedimui (tik šiai svetainei); kamera ir vieta nenaudojami.
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;
