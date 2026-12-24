import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Moderation workspace",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false, noarchive: true } }
};

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
