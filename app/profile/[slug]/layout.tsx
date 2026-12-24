import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";

const siteUrl = "https://www.trystpilot.co.uk";

type Props = { children: React.ReactNode; params: { slug: string } };

function cleanDescription(value: string | null | undefined, fallback: string) {
  const text = (value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? (text.length > 155 ? text.slice(0, 152).trimEnd() + "..." : text) : fallback;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = params.slug;
  let canonicalSlug = slug;
  const fallbackTitle = "Public dating and relationship profile";
  const fallbackDescription = "Explore this public Trystpilot profile and read approved first-hand dating and relationship experiences.";
  const canonicalUrl = () => siteUrl + "/profile/" + encodeURIComponent(canonicalSlug);

  try {
    const supabase = await createClient();
    const { data: person } = await supabase
      .from("reviewed_people")
      .select("public_first_name,town,biography,publication_status")
      .eq("public_slug", slug)
      .eq("publication_status", "approved")
      .maybeSingle();

    let displayName = person?.public_first_name || "";
    let town = person?.town || "";
    let biography = person?.biography || "";

    if (!displayName) {
      const { data } = await supabase.rpc("get_member_public_profile", { p_slug: slug });
      const member = Array.isArray(data) ? data[0] : data;
      if (member) {
        displayName = member.display_name || "Trystpilot member";
        biography = member.biography || "";
        const { data: resolvedSlug } = await supabase.rpc("get_member_canonical_profile_slug", { p_member_slug: slug });
        if (resolvedSlug) canonicalSlug = resolvedSlug;
      }
    }

    if (!displayName) {
      return {
        title: fallbackTitle,
        description: fallbackDescription,
        alternates: { canonical: canonicalUrl() },
        robots: { index: false, follow: true }
      };
    }

    const title = town
      ? displayName + " – Dating Profile & Reviews in " + town
      : displayName + " – Dating Profile & Reviews";
    const description = cleanDescription(
      biography,
      "Read approved first-hand dating and relationship experiences on " + displayName + "'s public Trystpilot profile."
    );

    return {
      title,
      description,
      alternates: { canonical: canonicalUrl() },
      openGraph: {
        type: "profile",
        url: canonicalUrl(),
        title: title + " | Trystpilot",
        description,
        siteName: "Trystpilot"
      },
      twitter: { card: "summary", title: title + " | Trystpilot", description },
      robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
    };
  } catch {
    return {
      title: fallbackTitle,
      description: fallbackDescription,
      alternates: { canonical: canonicalUrl() },
      robots: { index: false, follow: true }
    };
  }
}

export default function PublicProfileLayout({ children }: Props) {
  return children;
}
