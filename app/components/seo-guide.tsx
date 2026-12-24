import Link from "next/link";

export type GuideSection = { heading: string; paragraphs: string[]; bullets?: string[] };

export default function SeoGuide({
  eyebrow, title, intro, sections, faqs, ctaTitle, ctaText, ctaHref = "/#reviews", ctaLabel = "Explore Trystpilot"
}: {
  eyebrow: string; title: string; intro: string; sections: GuideSection[];
  faqs?: { question: string; answer: string }[];
  ctaTitle: string; ctaText: string; ctaHref?: string; ctaLabel?: string;
}) {
  return (
    <main className="legal-page seo-guide-page">
      <header className="legal-header">
        <Link href="/" className="legal-back">← Trystpilot home</Link>
        <div className="eyebrow dark">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="legal-intro">{intro}</p>
      </header>
      <article className="legal-content">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            {section.bullets && <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
          </section>
        ))}
        {faqs?.length ? <section className="seo-faq"><h2>Frequently asked questions</h2>{faqs.map((faq) => <div key={faq.question}><h3>{faq.question}</h3><p>{faq.answer}</p></div>)}</section> : null}
        <section className="seo-guide-cta">
          <h2>{ctaTitle}</h2><p>{ctaText}</p><Link className="primary-btn" href={ctaHref}>{ctaLabel} ↗</Link>
        </section>
        <nav className="seo-related-links" aria-label="Related Trystpilot guides">
          <h2>Explore more</h2>
          <ul>
            <li><Link href="/dating-reviews">Dating reviews and experiences</Link></li>
            <li><Link href="/relationship-experiences">Relationship experiences</Link></li>
            <li><Link href="/how-it-works">How Trystpilot works</Link></li>
            <li><Link href="/share-your-experience">Share a dating experience</Link></li>
            <li><Link href="/community-standards">Community standards</Link></li>
            <li><Link href="/review-policy">Review policy</Link></li>
            <li><Link href="/help">Help centre</Link></li>
          </ul>
        </nav>
      </article>
    </main>
  );
}
