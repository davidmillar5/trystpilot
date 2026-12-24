import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Claim a Trystpilot Profile",
  description: "Learn how Trystpilot profile claims work, how public profiles are managed and how members can build their profile.",
  alternates: { canonical: "/claim" },
  openGraph: { title: "Claim a Trystpilot Profile", description: "Learn about Trystpilot public profiles and the profile claim process.", url: "https://trystpilot.co.uk/claim", type: "website" }
};

export default function ClaimLayout({ children }: { children: React.ReactNode }) {
  return children;
}
