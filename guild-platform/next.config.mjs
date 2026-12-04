/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  experimental: { instrumentationHook: true },
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host", value: "www.zetabot.com" }], destination: "https://zetabot.com/:path*", permanent: true }];
  },
};
export default config;
