import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/admin/login", request.url));
  const { data: role } = await db.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!role || !["admin", "manager", "moderator"].includes(role.role)) {
    return NextResponse.json({ error: "Not authorised" }, { status: 403 });
  }

  const form = await request.formData();
  const id = String(form.get("id") || "");
  const decision = String(form.get("decision") || "");
  const staffNotes = String(form.get("staff_notes") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id) || staffNotes.length > 3000 ||
      !["approved", "declined", "investigating"].includes(decision)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Apply the content change and amendment history atomically in the database.
  // The database re-runs safety checks and re-queues ratings of 3 or below.
  const { error } = await db.rpc("admin_apply_review_amendment", {
    p_amendment_id: id,
    p_decision: decision,
    p_staff_notes: staffNotes || null
  });

  if (error) {
    const notice = "Could not update amendment: " + error.message;
    return NextResponse.redirect(new URL("/admin?notice=" + encodeURIComponent(notice), request.url), { status: 303 });
  }

  const destination = role.role === "admin" ? "/admin" : "/manager";
  const notice = decision === "approved"
    ? "Amendment reviewed. Corrections rated 3 stars or below, or containing flagged content, return to moderation."
    : "Amendment request updated.";
  return NextResponse.redirect(new URL(destination + "?notice=" + encodeURIComponent(notice), request.url), { status: 303 });
}
