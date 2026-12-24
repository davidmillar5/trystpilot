import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") || "").trim();
  if (query.length < 2 || query.length > 80) return NextResponse.json({ suggestions: [] });
  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "8");
    url.searchParams.set("lang", "en");
    url.searchParams.append("osm_tag", "place");
    const response = await fetch(url.toString(), {
      headers: { "User-Agent": "Trystpilot/1.0 (UK place autocomplete)" },
      next: { revalidate: 3600 }
    });
    if (!response.ok) throw new Error("Place lookup unavailable");
    const data = await response.json();
    const suggestions = (data.features || [])
      .filter((feature: any) => {
        const p = feature.properties || {};
        return String(p.country || "").toLowerCase() === "united kingdom" &&
          ["city", "town", "village", "hamlet", "suburb"].includes(String(p.osm_value || p.type || "").toLowerCase());
      })
      .map((feature: any) => {
        const p = feature.properties || {};
        const name = String(p.name || "").trim();
        const region = String(p.state || p.county || "").trim();
        return name && region && region.toLowerCase() !== name.toLowerCase() ? name + ", " + region : name;
      })
      .filter((value: string, index: number, all: string[]) => value && all.indexOf(value) === index)
      .slice(0, 8);
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [], error: "Town suggestions are temporarily unavailable." }, { status: 503 });
  }
}
