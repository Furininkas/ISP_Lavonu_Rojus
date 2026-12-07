/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL || 'http://localhost:5000';

const nextConfig = {
  // The browser only talks to the Next.js server; /api and /uploads are proxied to the ASP.NET backend.
  // This keeps the login cookie first-party and avoids CORS in the browser.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${backend}/api/:path*` },
      { source: '/uploads/:path*', destination: `${backend}/uploads/:path*` },
    ];
  },
};

module.exports = nextConfig;
