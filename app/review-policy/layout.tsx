import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Review Policy",
  description: "Understand Trystpilot's review rules, moderation process, first-hand experience requirements and content standards.",
  alternates: { canonical: "/review-policy" }
};

export default function ReviewPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
