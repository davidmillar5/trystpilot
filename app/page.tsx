"use client";

import { useMemo, useState } from "react";

const categories = ["All experiences", "Dating", "Relationships", "Trust & honesty", "Ex-partners"];
const examples = [
  { category: "Dating", rating: "4.0", title: "A genuinely thoughtful first date", body: "Good communication, clear plans and a relaxed experience. An example review showing the kind of first-person feedback this community is for.", tag: "Communication", date: "Example review" },
  { category: "Relationships", rating: "2.0", title: "We wanted different things", body: "The experience became difficult when expectations were not discussed openly. This sample demonstrates a measured, personal account.", tag: "Expectations", date: "Example review" },
  { category: "Trust & honesty", rating: "3.0", title: "A lesson in asking direct questions", body: "I learned that honest conversations early on matter. Reviews should focus on your own experience, not speculation or personal details.", tag: "Honesty", date: "Example review" }
];

export default function Home() {
  const [category, setCategory] = useState("All experiences");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const visible = useMemo(() => examples.filter((item) =>
    (category === "All experiences" || item.category === category) &&
    (item.title + " " + item.body + " " + item.category).toLowerCase().includes(query.toLowerCase())
  ), [category, query]);

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#"><img src="/trystpilot-icon.svg" alt="" className="brand-symbol" /><span className="brand-word"><span>Tryst</span><span>pilot</span></span></a>
        <nav><a href="#reviews">Explore</a><a href="#standards">Our standards</a></nav>
        <button className="nav-cta" onClick={() => { setShowForm(true); setSubmitted(false); }}>Share an experience <span>↗</span></button>
      </header>

      <section className="hero">
        <div className="hero-glow" />
        <div className="eyebrow"><span className="eyebrow-line" /> A MORE THOUGHTFUL WAY TO DATE</div>
        <h1>Real experiences.<br /><em>Better decisions.</em></h1>
        <p className="hero-copy">Dating and relationships are personal. Learn from honest experiences, reflect on your own, and make choices with a little more confidence.</p>
        <div className="hero-actions"><a className="primary-btn" href="#reviews">Explore experiences <span>↘</span></a><button className="text-btn" onClick={() => { setShowForm(true); setSubmitted(false); }}>Share your story <span>↗</span></button></div>
        <div className="hero-note"><span className="note-star">✳</span> Built around respect, privacy and first-hand experiences.</div>
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
      </section>

      <section className="intro-strip"><div><span className="strip-number">01</span><span>Read real-world perspectives</span></div><div><span className="strip-number">02</span><span>Share with care and honesty</span></div><div><span className="strip-number">03</span><span>Help make dating more transparent</span></div></section>

      <section className="reviews-section" id="reviews">
        <div className="section-heading"><div><div className="eyebrow dark"><span className="eyebrow-line" /> THE COMMUNITY JOURNAL</div><h2>Experiences worth<br /><em>learning from.</em></h2></div><p>Every story is a perspective, not a verdict. Browse thoughtful accounts shared to help others navigate modern relationships.</p></div>
        <div className="search-wrap"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search experiences, topics or themes..." aria-label="Search experiences" /></div>
        <div className="filters">{categories.map(item => <button key={item} className={category === item ? "filter active" : "filter"} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <div className="review-grid">{visible.map((item, i) => <article className="review-card" key={item.title}><div className="card-top"><span className="card-category">{item.category}</span><span className="card-date">{item.date}</span></div><div className="rating"><strong>{item.rating}</strong><span>★ ★ ★ ★ ★</span></div><h3>{item.title}</h3><p>{item.body}</p><div className="card-bottom"><span className="topic-tag">{item.tag}</span><span className="read-more">Sample story ↗</span></div></article>)}</div>
        {visible.length === 0 && <p className="empty">No sample experiences match that search. Try another term or category.</p>}
        <p className="sample-note">These are illustrative sample reviews, not real people or real submissions.</p>
      </section>

      <section className="standards" id="standards"><div className="standards-copy"><div className="eyebrow"><span className="eyebrow-line" /> OUR PROMISE</div><h2>Honest stories.<br /><em>Handled responsibly.</em></h2><p>Trust starts with how a community treats people. Trystpilot is being designed around clear standards, careful moderation and respect for privacy.</p></div><div className="standard-list"><div><span>01</span><section><h3>First-hand experiences</h3><p>Share what you personally experienced. Keep speculation and hearsay out.</p></section></div><div><span>02</span><section><h3>Privacy by design</h3><p>No addresses, contact details, intimate images or identifying personal information.</p></section></div><div><span>03</span><section><h3>Fairness and moderation</h3><p>Reports, complaints and a right-to-reply process are essential before public publishing.</p></section></div></div></section>

      <section className="closing"><div className="eyebrow"><span className="eyebrow-line" /> YOUR EXPERIENCE MATTERS</div><h2>Make space for<br /><em>better conversations.</em></h2><button className="primary-btn" onClick={() => { setShowForm(true); setSubmitted(false); }}>Share an experience <span>↗</span></button></section>
      <footer><a className="brand" href="#"><img src="/trystpilot-logo.svg" alt="Trystpilot" className="brand-logo" /></a><span>Thoughtful by design. Built with care.</span><span>© 2026 Trystpilot</span></footer>

      {showForm && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowForm(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Close">×</button>{submitted ? <><div className="eyebrow dark">THANK YOU</div><h2 id="modal-title">Your voice<br /><em>matters.</em></h2><p>This is a visual prototype. Nothing has been saved or published.</p><button className="primary-btn" onClick={() => setShowForm(false)}>Close</button></> : <><div className="eyebrow dark">SHARE WITH CARE</div><h2 id="modal-title">Tell your<br /><em>story.</em></h2><p className="form-intro">This preview shows the planned submission experience. It does not send or publish anything.</p><label>Experience category<select defaultValue="Dating"><option>Dating</option><option>Relationships</option><option>Trust & honesty</option><option>Ex-partners</option></select></label><label>Review headline<input placeholder="Summarise your experience" /></label><label>Your experience<textarea rows={5} placeholder="Focus on what you personally experienced. Avoid names and identifying details." /></label><div className="privacy-reminder">Please do not include names, contact details, addresses, intimate images or other identifying information.</div><label className="consent"><input type="checkbox" /> I confirm this is a first-hand account and contains no identifying personal information.</label><button className="primary-btn full" onClick={() => setSubmitted(true)}>Preview complete <span>↗</span></button></>}</section></div>}
    </main>
  );
}