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
    <main className="portal-page seo-guide-page">
      <header className="portal-header">
        <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
        <Link href="/">Back to home ↗</Link>
      </header>
      <article className="portal-card portal-wide legal-card seo-guide-card">
        <div className="eyebrow dark">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="legal-intro">{intro}</p>
        <nav className="legal-toc" aria-label="On this page">
          <strong>On this page</strong>
          {sections.map((section, index) => <a key={section.heading} href={`#guide-section-${index + 1}`}>{section.heading}</a>)}
          {faqs?.length ? <a href="#guide-faq">Frequently asked questions</a> : null}
        </nav>
        {sections.map((section, index) => (
          <section className="legal-section" id={`guide-section-${index + 1}`} key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
            {section.bullets && <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
          </section>
        ))}
        {faqs?.length ? <section className="legal-section seo-faq" id="guide-faq"><h2>Frequently asked questions</h2>{faqs.map((faq) => <div key={faq.question}><h3>{faq.question}</h3><p>{faq.answer}</p></div>)}</section> : null}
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
