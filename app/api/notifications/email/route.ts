import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type NotificationRecord = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  href: string | null;
  notification_type: string;
  email_status: string;
};

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status });

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char] || char);
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.NOTIFICATION_WEBHOOK_SECRET;
  const suppliedSecret = request.headers.get("x-trystpilot-notification-secret");
  if (!expectedSecret || !suppliedSecret || suppliedSecret !== expectedSecret) {
    return json({ error: "Not authorised" }, 401);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!supabaseUrl || !serviceKey || !resendKey) {
    console.error("Email notification environment variables are missing.");
    return json({ error: "Email service is not configured" }, 500);
  }

  let payload: { notification_id?: string };
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const notificationId = payload.notification_id;
  if (!notificationId || !/^[0-9a-f-]{36}$/i.test(notificationId)) {
    return json({ error: "Invalid notification ID" }, 400);
  }

  const base = supabaseUrl.replace(/\/$/, "");
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json"
  };

  const recordResponse = await fetch(
    `${base}/rest/v1/member_notifications?id=eq.${notificationId}&select=id,user_id,title,message,href,notification_type,email_status`,
    { headers, cache: "no-store" }
  );
  if (!recordResponse.ok) {
    console.error("Could not load notification:", await recordResponse.text());
    return json({ error: "Could not load notification" }, 502);
  }
  const records = await recordResponse.json() as NotificationRecord[];
  const notification = records[0];
  if (!notification) return json({ error: "Notification not found" }, 404);
  if (notification.email_status === "sent") return json({ ok: true, already_sent: true });
  if (notification.email_status === "sending") return json({ ok: true, already_processing: true });

  const claimResponse = await fetch(
    `${base}/rest/v1/member_notifications?id=eq.${notificationId}&email_status=eq.pending`,
    {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({ email_status: "sending", email_error: null })
    }
  );
  if (!claimResponse.ok) {
    console.error("Could not claim email notification:", await claimResponse.text());
    return json({ error: "Could not queue email" }, 502);
  }
  const claimedRows = await claimResponse.json() as { id: string }[];
  if (!claimedRows.length) return json({ ok: true, already_processing: true });

  const userResponse = await fetch(
    `${base}/auth/v1/admin/users/${notification.user_id}`,
    { headers, cache: "no-store" }
  );
  if (!userResponse.ok) {
    const detail = await userResponse.text();
    await markEmailFailure(base, headers, notificationId, "Could not retrieve member email.");
    console.error("Could not retrieve notification recipient:", detail);
    return json({ error: "Could not retrieve recipient" }, 502);
  }
  const user = await userResponse.json() as { email?: string };
  if (!user.email) {
    await markEmailFailure(base, headers, notificationId, "The account has no email address.");
    return json({ error: "Recipient has no email address" }, 422);
  }

  const preferenceResponse = await fetch(
    `${base}/rest/v1/member_profiles?id=eq.${notification.user_id}&select=email_notification_preferences`,
    { headers, cache: "no-store" }
  );
  if (!preferenceResponse.ok) {
    await markEmailFailure(base, headers, notificationId, "Could not load email preferences.");
    return json({ error: "Could not load email preferences" }, 502);
  }
  const preferenceRows = await preferenceResponse.json() as { email_notification_preferences?: Record<string, boolean> }[];
  const preferences = preferenceRows[0]?.email_notification_preferences || {};
  if (preferences[notification.notification_type] !== true) {
    await fetch(`${base}/rest/v1/member_notifications?id=eq.${notificationId}`, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ email_status: "skipped", email_error: null })
    });
    return json({ ok: true, email_skipped: true });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trystpilot.co.uk";
  const href = notification.href?.startsWith("/") ? notification.href : "/account";
  const actionUrl = new URL(href, siteUrl).toString();
  const title = notification.title || "You have a new Trystpilot notification";
  const message = notification.message || "There has been activity on your account.";

  const emailResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: "Trystpilot <no-reply@auth.trystpilot.co.uk>",
      to: [user.email],
      subject: `Trystpilot: ${title}`,
      text: `${title}\n\n${message}\n\nView your account: ${actionUrl}\n\nYou received this email because notifications are enabled for your Trystpilot account.`,
      html: `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f5f6f8;font-family:Arial,sans-serif;color:#20242b"><table role="presentation" style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;width:100%"><tr><td><h1 style="font-size:22px;margin:0 0 20px;color:#20242b">Trystpilot</h1><h2 style="font-size:19px;margin:0 0 12px;color:#20242b">${escapeHtml(title)}</h2><p style="font-size:15px;line-height:1.6;margin:0 0 24px;color:#4b5563">${escapeHtml(message)}</p><p style="margin:0 0 24px"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#20242b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:7px;font-weight:bold">View notification</a></p><p style="font-size:12px;line-height:1.5;color:#7b8491;margin:0">You received this email because notifications are enabled for your Trystpilot account.</p></td></tr></table></body></html>`
    })
  });

  if (!emailResponse.ok) {
    const detail = await emailResponse.text();
    await markEmailFailure(base, headers, notificationId, "Resend could not send the email.");
    console.error("Resend email error:", detail);
    return json({ error: "Email provider rejected the message" }, 502);
  }

  await fetch(
    `${base}/rest/v1/member_notifications?id=eq.${notificationId}`,
    {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({ email_status: "sent", email_sent_at: new Date().toISOString(), email_error: null })
    }
  );
  return json({ ok: true });
}

async function markEmailFailure(
  base: string,
  headers: Record<string, string>,
  id: string,
  reason: string
) {
  await fetch(`${base}/rest/v1/member_notifications?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...headers, Prefer: "return=minimal" },
    body: JSON.stringify({ email_status: "failed", email_error: reason })
  });
}
