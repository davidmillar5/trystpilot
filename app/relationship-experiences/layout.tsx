import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Relationship Experiences & First-Hand Perspectives",
  description: "Explore thoughtful perspectives on dating and relationships, communication, compatibility, expectations and personal experiences.",
  alternates: { canonical: "/relationship-experiences" },
  openGraph: { type: "article", title: "Relationship Experiences & First-Hand Perspectives | Trystpilot", description: "Explore thoughtful perspectives on dating and relationships, communication, compatibility, expectations and personal experiences.", url: "https://trystpilot.co.uk/relationship-experiences", siteName: "Trystpilot" }
};

export default function GuideLayout({ children }: { children: React.ReactNode }) { return children; }
