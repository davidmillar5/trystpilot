import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Trystpilot",
  description: "Contact the Trystpilot team with questions, support requests or concerns about the platform.",
  alternates: { canonical: "/contact" },
  openGraph: {
    type: "website",
    title: "Contact Trystpilot | Trystpilot",
    description: "Contact the Trystpilot team with questions, support requests or concerns about the platform.",
    url: "https://www.trystpilot.co.uk/contact"
  }
};

export default function PageLayout({ children }: { children: React.ReactNode }) {
  return children;
}
