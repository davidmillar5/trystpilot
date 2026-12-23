"use client";

import Link from "next/link";

const groups = [
  {
    title: "Getting started",
    items: [
      { q: "What is Trystpilot?", a: "Trystpilot is a place to read and share first-hand perspectives about dating, relationships and casual connections. Reviews are personal accounts, not background checks or independently verified findings." },
      { q: "Do I need an account to read reviews?", a: "No. Publicly approved profiles and reviews are intended to be viewable without signing in. You will need an account to submit a review or use member features." },
      { q: "How do I create an account?", a: <>Use <Link href="/account/register" target="_blank" rel="noopener noreferrer">Create an account</Link>. You will be asked to provide an email address and password and confirm your email address before signing in.</> },
      { q: "How do I sign in?", a: <>Go to <Link href="/account/login" target="_blank" rel="noopener noreferrer">Sign in</Link>. If you have forgotten your password, use the <Link href="/account/forgot-password" target="_blank" rel="noopener noreferrer">password reset page</Link>.</> }
    ]
  },
  {
    title: "Reviews",
    items: [
      { q: "How do I submit a review?", a: <>Create an account or sign in, then use the Share your story form on the <Link href="/" target="_blank" rel="noopener noreferrer">home page</Link>. Reviews must be first-hand, respectful and avoid identifying or private information.</> },
      { q: "Are reviews published immediately?", a: "No. New submissions are held for moderation. A review should only become public after it has been approved by the Trystpilot moderation team." },
      { q: "Does approval mean a review is verified?", a: "No. Approval means it has passed moderation checks at that time. Trystpilot does not independently verify the events described or guarantee that a review is complete or accurate." },
      { q: "Can I edit or delete a review?", a: "There is not currently a self-service review editing or deletion feature. If you need to raise a concern about content, use the report process and explain what needs attention." },
      { q: "Can I review the same person more than once?", a: "The current submission flow creates a new profile record for each submission. Please avoid duplicate or repeated submissions; profile matching and duplicate handling still need further development." }
    ]
  },
  {
    title: "Profiles",
    items: [
      { q: "What information appears on a public profile?", a: "The intended public profile uses limited information, such as a first name and broad town or city, alongside approved reviews. Do not submit surnames, addresses, workplaces, contact details or other identifying information." },
      { q: "How do I claim my profile?", a: <>Profile claiming is not open yet. The <Link href="/claim" target="_blank" rel="noopener noreferrer">Claim your profile page</Link> explains the intended process. Please do not send identity documents or private details while this feature is unavailable.</> },
      { q: "Can I respond to a review about me?", a: "A right-of-reply process is part of the planned service, but member response functionality is not yet available. You can currently raise a concern through the reporting form." },
      { q: "Does claiming a profile remove reviews?", a: "No. A profile claim would not give someone ownership of reviews or an automatic right to remove criticism. Claims and responses are separate from review moderation." }
    ]
  },
  {
    title: "Safety, privacy and complaints",
    items: [
      { q: "How do I report a profile or review?", a: <>Open the <Link href="/report" target="_blank" rel="noopener noreferrer">Report a concern form</Link>, paste the link to the relevant profile or review, choose a reason and explain the issue. You must be signed in to submit through the current form.</> },
      { q: "What if I do not have an account?", a: <>The current online reporting form requires a member account. You can create one using <Link href="/account/register" target="_blank" rel="noopener noreferrer">this registration page</Link>. Do not assume a report has been received unless the form confirms successful submission.</> },
      { q: "What should I never include in a review?", a: "Do not include surnames, home or work addresses, phone numbers, email addresses, social media handles, intimate images, identity documents, threats or unnecessary sensitive personal information. Focus on what you personally experienced." },
      { q: "How does Trystpilot handle complaints?", a: <>Reports are intended to be assessed under the <Link href="/review-policy" target="_blank" rel="noopener noreferrer">Reviews &amp; Complaints Policy</Link>. Read the <Link href="/community-standards" target="_blank" rel="noopener noreferrer">Community Standards</Link> for the rules that apply to content.</> },
      { q: "How is my personal information used?", a: <>Read the <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice</Link> for information about personal data and your rights. The <Link href="/cookies" target="_blank" rel="noopener noreferrer">Cookie Policy</Link> explains cookies used on the site.</> }
    ]
  },
  {
    title: "Account help",
    items: [
      { q: "I have not received my confirmation email. What should I do?", a: "Check your junk or spam folder and search for an email from Trystpilot or Supabase. If it has not arrived, wait a little before requesting another email; repeated requests may be rate-limited." },
      { q: "I have forgotten my password. What should I do?", a: <>Use the <Link href="/account/forgot-password" target="_blank" rel="noopener noreferrer">Forgot password page</Link> and follow the email instructions.</> },
      { q: "How do I close my account or ask about my data?", a: <>Contact the site operator using the contact details in the <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice</Link>. The account deletion and data request process must be handled by the operator.</> }
    ]
  }
];

export default function HelpPage() {
  return <main className="portal-page">
    <header className="portal-header">
      <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
      <Link href="/" target="_blank" rel="noopener noreferrer">Open home page ↗</Link>
    </header>
    <article className="portal-card portal-wide help-card">
      <div className="eyebrow dark">HELP CENTRE</div>
      <h1>How can we<br/><em>help?</em></h1>
      <p className="legal-intro">Answers to common questions about accounts, reviews, profiles, privacy and reporting concerns.</p>
      <nav className="help-toc" aria-label="Help topics">
        {groups.map((group, i) => <a key={group.title} href={`#help-${i + 1}`}>{group.title}</a>)}
      </nav>
      {groups.map((group, i) => <section className="help-group" id={`help-${i + 1}`} key={group.title}>
        <h2>{group.title}</h2>
        <div className="help-questions">
          {group.items.map(item => <details className="help-item" key={item.q}>
            <summary>{item.q}</summary>
            <div className="help-answer"><p>{item.a}</p></div>
          </details>)}
        </div>
      </section>)}
      <div className="help-contact">
        <h2>Still need help?</h2>
        <p>For account, website or general enquiries, use our Contact Us form. If you have lost access to your registered email or mobile, submit an account recovery request. For a concern about a profile or review, use the reporting form.</p>
        <div className="help-actions">
          <Link className="primary-btn" href="/contact" target="_blank" rel="noopener noreferrer">Contact us ↗</Link><Link href="/account-recovery" target="_blank" rel="noopener noreferrer">Account recovery ↗</Link><Link href="/report" target="_blank" rel="noopener noreferrer">Report a concern ↗</Link>
          <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice ↗</Link>
        </div>
      </div>
      <div className="legal-bottom">
        <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy</Link>
        <Link href="/community-standards" target="_blank" rel="noopener noreferrer">Community standards</Link>
        <Link href="/review-policy" target="_blank" rel="noopener noreferrer">Reviews &amp; complaints</Link>
        <Link href="/terms" target="_blank" rel="noopener noreferrer">Terms</Link>
        <Link href="/cookies" target="_blank" rel="noopener noreferrer">Cookies</Link>
      </div>
    </article>
  </main>;
}
