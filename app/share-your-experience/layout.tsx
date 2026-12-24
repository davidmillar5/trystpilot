import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How to Share a Dating Experience | Trystpilot",
  description: "Learn how to write a useful first-hand dating or relationship review for Trystpilot while protecting privacy and respecting others.",
  alternates: { canonical: "/share-your-experience" },
  openGraph: { type: "article", title: "How to Share a Dating Experience | Trystpilot | Trystpilot", description: "Learn how to write a useful first-hand dating or relationship review for Trystpilot while protecting privacy and respecting others.", url: "https://trystpilot.co.uk/share-your-experience", siteName: "Trystpilot" }
};

export default function GuideLayout({ children }: { children: React.ReactNode }) { return children; }
