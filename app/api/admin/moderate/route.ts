import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/admin/login", request.url));
  const { data: role } = await supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!role) return NextResponse.json({ error: "Not authorised" }, { status: 403 });

  const form = await request.formData();
  const type = String(form.get("type") || "");
  const id = String(form.get("id") || "");
  const decision = String(form.get("decision") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid record" }, { status: 400 });

  if (type === "review" && ["approved", "rejected"].includes(decision)) {
    const { data: review, error: readError } = await supabase.from("reviews").select("person_id,status,potential_duplicate").eq("id", id).maybeSingle();
    if (readError || !review) return NextResponse.json({ error: "Review not found" }, { status: 404 });
    if (review.status === "approved" && decision === "rejected" && role.role !== "admin") return NextResponse.json({ error: "Only an administrator can remove a published review." }, { status: 403 });
    const { error } = await supabase.from("reviews").update({ status: decision, moderated_at: new Date().toISOString(), moderated_by: user.id, potential_duplicate: false }).eq("id", id);
    if (error) return NextResponse.json({ error: "Could not update review" }, { status: 500 });
    const { data: personReviews, error: statusReadError } = await supabase.from("reviews").select("status").eq("person_id", review.person_id);
    if (statusReadError) return NextResponse.json({ error: "Review updated, but profile status could not be checked" }, { status: 500 });
    const statuses = (personReviews || []).map((item) => item.status);
    const profileStatus = statuses.includes("approved") ? "approved" : statuses.includes("pending") ? "pending" : "rejected";
    const { error: personError } = await supabase.from("reviewed_people").update({ publication_status: profileStatus }).eq("id", review.person_id);
    if (personError) return NextResponse.json({ error: "Review updated, but profile publication status could not be updated" }, { status: 500 });
  } else if (type === "response" && ["approved", "rejected"].includes(decision)) {
    const { error } = await supabase.from("review_responses").update({ status: decision }).eq("id", id).eq("status", "pending");
    if (error) return NextResponse.json({ error: "Could not update response" }, { status: 500 });
  } else if (type === "report" && ["investigating", "resolved", "dismissed"].includes(decision)) {
    const { error } = await supabase.from("reports").update({ status: decision }).eq("id", id);
    if (error) return NextResponse.json({ error: "Could not update report" }, { status: 500 });
  } else if (type === "claim" && ["approved", "rejected"].includes(decision)) {
    const { data: claim, error: readError } = await supabase.from("profile_claims").select("person_id,claimant_id").eq("id", id).maybeSingle();
    if (readError || !claim) return NextResponse.json({ error: "Claim not found" }, { status: 404 });
    const { error } = await supabase.from("profile_claims").update({ status: decision }).eq("id", id);
    if (error) return NextResponse.json({ error: "Could not update claim" }, { status: 500 });
    if (decision === "approved") {
      const { error: personError } = await supabase.from("reviewed_people").update({ claimed_by: claim.claimant_id, claim_status: "claimed" }).eq("id", claim.person_id);
      if (personError) return NextResponse.json({ error: "Claim updated, but profile could not be assigned" }, { status: 500 });
    }
  } else return NextResponse.json({ error: "Invalid moderation action" }, { status: 400 });

  const destination = role.role === "admin" ? "/admin" : "/manager";
  return NextResponse.redirect(new URL(destination + "?notice=Change%20saved", request.url), { status: 303 });
}
