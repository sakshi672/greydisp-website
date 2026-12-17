/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server build for the Cloud Run container (see Dockerfile). Ignored by Vercel.
  output: 'standalone',
  // PGlite ships WASM + data files and must not be bundled by webpack.
  serverExternalPackages: ['@electric-sql/pglite', 'postgres', 'bcryptjs'],
  transpilePackages: ['three'],
  poweredByHeader: false,
  // Admin image uploads allow up to 4 MB; Server Actions default to 1 MB. Vercel caps request bodies at 4.5 MB.
  // allowedOrigins: requests arrive via Firebase Hosting on the custom domain.
  experimental: { serverActions: { bodySizeLimit: '4.5mb', allowedOrigins: ['greydisp.com', 'www.greydisp.com'] } },
  // db/schema.sql is read at runtime to migrate the database.
  outputFileTracingIncludes: { '/**': ['./db/**'] },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
