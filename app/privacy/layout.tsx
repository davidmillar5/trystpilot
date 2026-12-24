import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "Read how Trystpilot handles personal information, profile details, reviews, cookies and account data.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    title: "Privacy policy | Trystpilot",
    description: "Read how Trystpilot handles personal information, profile details, reviews, cookies and account data.",
    url: "https://trystpilot.co.uk/privacy"
  }
};

export default function PageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
