import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/account",
        "/admin",
        "/manager",
        "/api/",
        "/auth/",
        "/report",
        "/account-recovery/"
      ]
    },
    sitemap: "https://www.trystpilot.co.uk/sitemap.xml",
    host: "https://www.trystpilot.co.uk"
  };
}
