import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community Standards",
  description: "Read Trystpilot's community standards for respectful, first-hand reviews, privacy, safety and responsible participation.",
  alternates: { canonical: "/community-standards" }
};

export default function CommunityStandardsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
