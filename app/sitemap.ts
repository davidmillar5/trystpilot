import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

const siteUrl = "https://trystpilot.co.uk";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: siteUrl + "/help", changeFrequency: "monthly", priority: 0.7 },
    { url: siteUrl + "/claim", changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl + "/community-standards", changeFrequency: "yearly", priority: 0.4 },
    { url: siteUrl + "/review-policy", changeFrequency: "yearly", priority: 0.4 },
    { url: siteUrl + "/privacy", changeFrequency: "yearly", priority: 0.3 },
    { url: siteUrl + "/terms", changeFrequency: "yearly", priority: 0.3 },
    { url: siteUrl + "/cookies", changeFrequency: "yearly", priority: 0.3 }
  ];

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("reviewed_people")
      .select("public_slug,created_at")
      .eq("publication_status", "approved")
      .not("public_slug", "is", null)
      .limit(10000);

    if (error || !data) return staticPages;

    const profilePages: MetadataRoute.Sitemap = data
      .filter((person: { public_slug: string | null }) => !!person.public_slug)
      .map((person: { public_slug: string; created_at?: string | null }) => ({
        url: siteUrl + "/profile/" + encodeURIComponent(person.public_slug),
        lastModified: person.created_at ? new Date(person.created_at) : undefined,
        changeFrequency: "weekly" as const,
        priority: 0.6
      }));

    return [...staticPages, ...profilePages];
  } catch {
    return staticPages;
  }
}
