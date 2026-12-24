import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How Trystpilot Works | Profiles, Reviews & Moderation",
  description: "Find out how Trystpilot public profiles, first-hand reviews, member accounts, profile matching and moderation are intended to work.",
  alternates: { canonical: "/how-it-works" },
  openGraph: { type: "article", title: "How Trystpilot Works | Profiles, Reviews & Moderation | Trystpilot", description: "Find out how Trystpilot public profiles, first-hand reviews, member accounts, profile matching and moderation are intended to work.", url: "https://trystpilot.co.uk/how-it-works", siteName: "Trystpilot" }
};

export default function GuideLayout({ children }: { children: React.ReactNode }) { return children; }
