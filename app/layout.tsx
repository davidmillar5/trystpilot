import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trystpilot — Real experiences. Better decisions.",
  description: "A thoughtful place to share and learn from relationship experiences.",
  icons: { icon: "/A2541E42-7A22-45A7-8438-AED9BB9F9366.png" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}