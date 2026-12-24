import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Relationship Experiences & Personal Reviews",
  description: "Explore thoughtful perspectives on dating and relationships, communication, compatibility, expectations and personal experiences.",
  alternates: { canonical: "/relationship-experiences" },
  openGraph: { type: "article", title: "Relationship Experiences & Personal Reviews | Trystpilot", description: "Explore thoughtful perspectives on dating and relationships, communication, compatibility, expectations and personal experiences.", url: "https://www.trystpilot.co.uk/relationship-experiences", siteName: "Trystpilot" }
};

export default function GuideLayout({ children }: { children: React.ReactNode }) { return children; }
