import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help Centre & FAQs",
  description: "Find answers about Trystpilot accounts, public profiles, reviews, moderation, privacy, profile claims and community standards.",
  alternates: { canonical: "/help" },
  openGraph: { title: "Trystpilot Help Centre", description: "Answers about accounts, profiles, reviews, moderation and privacy.", url: "https://trystpilot.co.uk/help", type: "website" }
};

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return children;
}
