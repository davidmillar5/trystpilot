import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const runtime = "nodejs";
function esc(s: string) { return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c)); }
export async function POST() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { data: claimed, error: claimError } = await db.rpc("claim_first_review_invite", { p_user_id: user.id });
  if (claimError) return NextResponse.json({ error: claimError.message }, { status: 500 });
  if (!claimed) return NextResponse.json({ sent: false, already_sent_or_incomplete: true });
  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ error: "Email service is not configured" }, { status: 500 });
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://trystpilot.co.uk";
  const url = new URL("/submit-review", site).toString();
  const name = String(user.user_metadata?.display_name || "there").split(" ")[0];
  const sent = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({
    from: "TrystPilot Support <support@trystpilot.co.uk>", to: [user.email], subject: "Welcome to TrystPilot — share your first experience",
    text: "Hi " + name + ",\n\nYour TrystPilot profile is complete and live. You're ready to share your first review. Your honest experience could help someone else make a more informed decision. Please keep it fair, factual and based on your own experience.\n\nLeave your first review: " + url + "\n\nKind regards,\nTrystPilot Support Team",
    html: `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f5f3f6;font-family:Arial,sans-serif;color:#29232d"><table role="presentation" style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:34px;width:100%"><tr><td><h1 style="font-size:24px;color:#56366b">TrystPilot</h1><p>Hi ${esc(name)},</p><h2>Your profile is complete and live!</h2><p style="font-size:15px;line-height:1.7;color:#514b55">Welcome to TrystPilot. You're ready to share your first review. Your honest experience could help someone else make a more informed decision. Please keep it fair, factual and based on your own experience.</p><p style="margin:28px 0"><a href="${esc(url)}" style="display:inline-block;background:#56366b;color:#fff;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:bold">Leave your first review</a></p><p style="font-size:14px;line-height:1.6">Need a hand? Reply to this email and our support team will help.</p><p style="font-size:13px;color:#77717b">Kind regards,<br>TrystPilot Support Team</p></td></tr></table></body></html>`
  }) });
  if (!sent.ok) return NextResponse.json({ error: "Email provider could not send the message" }, { status: 502 });
  return NextResponse.json({ sent: true });
}
