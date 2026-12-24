import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Read the terms governing use of Trystpilot, public profiles, reviews and member accounts.",
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    title: "Terms of Use | Trystpilot",
    description: "Read the terms governing use of Trystpilot, public profiles, reviews and member accounts.",
    url: "https://trystpilot.co.uk/terms"
  }
};

export default function PageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
