/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser tests run a second dev server, which needs its own build folder.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  devIndicators: false,
};

export default nextConfig;
