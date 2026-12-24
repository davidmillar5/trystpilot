import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "Learn how Trystpilot uses cookies and similar technologies on its website.",
  alternates: { canonical: "/cookies" },
  openGraph: {
    type: "website",
    title: "Cookie Policy | Trystpilot",
    description: "Learn how Trystpilot uses cookies and similar technologies on its website.",
    url: "https://trystpilot.co.uk/cookies"
  }
};

export default function PageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
