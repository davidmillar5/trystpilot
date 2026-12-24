import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dating Reviews & Real Dating Experiences",
  description: "Learn how to read dating reviews thoughtfully, understand first-hand experiences and use Trystpilot's public profiles responsibly.",
  alternates: { canonical: "/dating-reviews" },
  openGraph: { type: "article", title: "Dating Reviews & Real Dating Experiences | Trystpilot", description: "Learn how to read dating reviews thoughtfully, understand first-hand experiences and use Trystpilot's public profiles responsibly.", url: "https://trystpilot.co.uk/dating-reviews", siteName: "Trystpilot" }
};

export default function GuideLayout({ children }: { children: React.ReactNode }) { return children; }
