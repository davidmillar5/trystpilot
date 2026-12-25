import type { Metadata } from "next";
import "./globals.css";

const siteUrl = "https://www.trystpilot.co.uk";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TrystPilot",
    template: "%s | TrystPilot"
  },
  description: "Read and share first-hand dating and relationship experiences. Explore public profiles and thoughtful reviews to make informed decisions.",
  applicationName: "TrystPilot",
  openGraph: {
    type: "website",
    siteName: "TrystPilot",
    title: "Dating & Relationship Experiences",
    description: "Real experiences. Better decisions. Read and share first-hand perspectives about dating and relationships.",
    images: [{ url: "/trystpilot-icon-updated.png", width: 512, height: 512, alt: "Trystpilot" }]
  },
  twitter: {
    card: "summary",
    title: "Dating & Relationship Experiences",
    description: "Read and share first-hand perspectives about dating, relationships and casual connections.",
    images: ["/trystpilot-icon-updated.png"]
  },
  icons: {
    icon: [{ url: "/icon.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/trystpilot-icon-updated.png", sizes: "512x512", type: "image/png" }]
  },
  appleWebApp: { capable: true, title: "TrystPilot", statusBarStyle: "default" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": siteUrl + "/#organization",
        name: "Trystpilot",
        url: siteUrl,
        logo: { "@type": "ImageObject", url: siteUrl + "/trystpilot-icon-updated.png" },
        description: "A platform for sharing first-hand dating and relationship experiences."
      },
      {
        "@type": "WebSite",
        "@id": siteUrl + "/#website",
        name: "Trystpilot",
        url: siteUrl,
        publisher: { "@id": siteUrl + "/#organization" },
        inLanguage: "en-GB"
      }
    ]
  };
  return <html lang="en-GB"><body>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} /></body></html>;
}
