import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const runtime = "nodejs";
function esc(s: string) { return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] || c)); }
export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const { data: role } = await db.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { user_id } = await request.json();
  if (typeof user_id !== "string" || !/^[0-9a-f-]{36}$/i.test(user_id)) return NextResponse.json({ error: "Invalid account" }, { status: 400 });
  const { data: member, error } = await db.rpc("admin_get_member_details", { p_user_id: user_id });
  if (error || !member?.email) return NextResponse.json({ error: error?.message || "No registered email address" }, { status: 404 });
  const complete = Boolean(member.profile?.profile_completed_at);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://trystpilot.co.uk";
  const url = new URL(complete ? "/submit-review" : "/account", site).toString();
  const firstName = String(member.profile?.display_name || member.user_metadata?.display_name || "there").split(" ")[0];
  const subject = complete ? "Your TrystPilot profile is live — share your first experience" : "Finish setting up your TrystPilot profile";
  const heading = complete ? "Your profile is live. Your voice matters." : "You’re nearly there — finish setting up your profile.";
  const body = complete
    ? "Your TrystPilot profile is ready. You can now share your first review and help people make more informed decisions based on real experiences. Keep it honest, fair and based on your own experience."
    : "You’ve created your TrystPilot account, but your profile setup isn’t complete yet. Finish adding your details so your profile is ready and you can start sharing experiences with the community.";
  const button = complete ? "Leave your first review" : "Complete my profile";
  const key = process.env.RESEND_API_KEY;
  if (!key) return NextResponse.json({ error: "Email service is not configured" }, { status: 500 });
  const sent = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({
    from: "TrystPilot Support <support@trystpilot.co.uk>", to: [member.email], subject,
    text: "Hi " + firstName + ",\n\n" + body + "\n\n" + button + ": " + url + "\n\nKind regards,\nTrystPilot Support Team\nhttps://www.trystpilot.co.uk",
    html: `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f5f3f6;font-family:Arial,sans-serif;color:#29232d"><table role="presentation" style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:34px;width:100%"><tr><td><h1 style="margin:0 0 28px;font-size:24px;color:#56366b">TrystPilot</h1><p style="font-size:15px">Hi ${esc(firstName)},</p><h2 style="font-size:22px;line-height:1.3">${esc(heading)}</h2><p style="font-size:15px;line-height:1.7;color:#514b55">${esc(body)}</p><p style="margin:28px 0"><a href="${esc(url)}" style="display:inline-block;background:#56366b;color:#fff;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:bold">${esc(button)}</a></p><p style="font-size:14px;line-height:1.6;color:#514b55">If you need a hand, just reply to this email and our support team will be happy to help.</p><p style="font-size:13px;color:#77717b">Kind regards,<br>TrystPilot Support Team<br><a href="https://www.trystpilot.co.uk">trystpilot.co.uk</a></p></td></tr></table></body></html>`
  }) });
  if (!sent.ok) return NextResponse.json({ error: "Email provider could not send the message" }, { status: 502 });
  return NextResponse.json({ sent: true, outcome: complete ? "first_review" : "complete_profile" });
}
