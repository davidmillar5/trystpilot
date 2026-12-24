import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Report a Trystpilot Concern",
  description: "Report a privacy, identification, safety, accuracy or policy concern to the Trystpilot moderation team.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } }
};

export default function ReportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
