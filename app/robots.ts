import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/account/",
        "/admin/",
        "/manager/",
        "/api/",
        "/auth/",
        "/report/",
        "/account-recovery/"
      ]
    },
    sitemap: "https://trystpilot.co.uk/sitemap.xml",
    host: "https://trystpilot.co.uk"
  };
}
