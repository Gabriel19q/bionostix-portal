import type { NextConfig } from "next";

// Netlify sets CONTEXT and DEPLOY_PRIME_URL while building. In deploy previews the links in emails
// should lead back to the preview, not to the live portal (which may run an older version).
const isPreview = process.env.CONTEXT === "deploy-preview" || process.env.CONTEXT === "branch-deploy";

const nextConfig: NextConfig = {
  env: { PREVIEW_SITE_URL: isPreview ? process.env.DEPLOY_PRIME_URL ?? "" : "" },
  // The legal notice moved to the website; old links (e.g. in emails) keep working
  async redirects() {
    return [{ source: "/legal-notice", destination: "https://www.bionostix-germany.de/impressum", permanent: false }];
  },
  experimental: {
    // Stock lists are sent to the server for preview and import
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
