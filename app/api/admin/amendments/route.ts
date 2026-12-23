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

  const { data: amendment, error: readError } = await db
    .from("review_amendment_requests")
    .select("id,review_id,request_type,proposed_category,proposed_rating,proposed_headline,proposed_body,status")
    .eq("id", id)
    .maybeSingle();
  if (readError || !amendment) return NextResponse.json({ error: "Amendment request not found" }, { status: 404 });
  if (!["open", "investigating"].includes(amendment.status)) {
    return NextResponse.json({ error: "This request has already been handled" }, { status: 409 });
  }
  if (amendment.request_type === "removal" && decision === "approved" && role.role !== "admin") {
    return NextResponse.json({ error: "Only an administrator can remove a published review." }, { status: 403 });
  }

  if (decision === "approved") {
    const { data: review, error: reviewReadError } = await db.from("reviews")
      .select("id,status").eq("id", amendment.review_id).maybeSingle();
    if (reviewReadError || !review || review.status !== "approved") {
      return NextResponse.json({ error: "The original review is no longer published; review its current status before handling this request." }, { status: 409 });
    }

    const changes = amendment.request_type === "removal"
      ? { status: "removed", moderated_at: new Date().toISOString(), moderated_by: user.id }
      : {
          category: amendment.proposed_category,
          rating: amendment.proposed_rating,
          headline: amendment.proposed_headline,
          body: amendment.proposed_body,
          moderated_at: new Date().toISOString(),
          moderated_by: user.id
        };
    const { error: updateReviewError } = await db.from("reviews").update(changes).eq("id", amendment.review_id);
    if (updateReviewError) {
      return NextResponse.redirect(new URL("/admin?notice=" + encodeURIComponent("Could not apply the amendment: " + updateReviewError.message), request.url), { status: 303 });
    }
  }

  const { error: updateRequestError } = await db.from("review_amendment_requests").update({
    status: decision,
    staff_notes: staffNotes || null,
    handled_by: decision === "investigating" ? null : user.id,
    handled_at: decision === "investigating" ? null : new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq("id", id);
  if (updateRequestError) {
    return NextResponse.redirect(new URL("/admin?notice=" + encodeURIComponent("The review action was applied, but the request history could not be updated. Please investigate immediately."), request.url), { status: 303 });
  }

  const destination = role.role === "admin" ? "/admin" : "/manager";
  return NextResponse.redirect(new URL(destination + "?notice=Amendment%20request%20updated", request.url), { status: 303 });
}
