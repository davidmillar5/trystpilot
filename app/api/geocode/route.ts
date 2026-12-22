import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length > 80) return NextResponse.json({ error: "Enter a valid town or postcode." }, { status: 400 });
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", q);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("countrycodes", "gb");
    url.searchParams.set("limit", "1");
    const response = await fetch(url, {
      headers: { "User-Agent": "Trystpilot/1.0 (location search; trystpilot.co.uk)" },
      next: { revalidate: 86400 }
    });
    if (!response.ok) return NextResponse.json({ error: "Location lookup is temporarily unavailable." }, { status: 502 });
    const results = await response.json();
    if (!results?.length) return NextResponse.json({ error: "Location not found." }, { status: 404 });
    return NextResponse.json({ lat: results[0].lat, lon: results[0].lon });
  } catch {
    return NextResponse.json({ error: "Location lookup is temporarily unavailable." }, { status: 502 });
  }
}
