import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/admin/login", request.url));

  const { data: role } = await db.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role !== "admin") {
    return NextResponse.json({ error: "Only administrators can manage member accounts." }, { status: 403 });
  }

  const form = await request.formData();
  const userId = String(form.get("user_id") || "");
  const action = String(form.get("action") || "");
  const reason = String(form.get("reason") || "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(userId) ||
      !["suspend", "reinstate", "delete"].includes(action) ||
      reason.length < 10 || reason.length > 1000) {
    return NextResponse.json({ error: "Check the account action and enter a reason of 10–1,000 characters." }, { status: 400 });
  }

  if (action === "delete") {
    // Remove public profile media through Supabase Storage before deleting the auth account.
    for (const bucket of ["member-avatars", "member-profile-gallery"]) {
      let offset = 0;
      while (true) {
        const { data: files, error: listError } = await db.storage.from(bucket).list(userId, {
          limit: 1000,
          offset
        });
        if (listError) {
          return NextResponse.redirect(
            new URL("/admin?notice=" + encodeURIComponent("Could not inspect the member's " + bucket + " files: " + listError.message), request.url),
            { status: 303 }
          );
        }
        const paths = (files || [])
          .filter(file => file.id !== null)
          .map(file => userId + "/" + file.name);
        if (paths.length) {
          const { error: removeError } = await db.storage.from(bucket).remove(paths);
          if (removeError) {
            return NextResponse.redirect(
              new URL("/admin?notice=" + encodeURIComponent("Could not remove the member's profile media: " + removeError.message), request.url),
              { status: 303 }
            );
          }
        }
        if (!files || files.length < 1000) break;
        offset += files.length;
      }
    }
  }

  const { error } = await db.rpc("admin_manage_member_account", {
    p_user_id: userId,
    p_action: action,
    p_reason: reason
  });

  if (error) {
    return NextResponse.redirect(
      new URL("/admin?notice=" + encodeURIComponent(error.message), request.url),
      { status: 303 }
    );
  }

  const notice = action === "suspend" ? "Member account suspended."
    : action === "reinstate" ? "Member account reinstated."
    : "Member account permanently deleted. Published reviews have been anonymised and retained.";

  return NextResponse.redirect(
    new URL("/admin?notice=" + encodeURIComponent(notice), request.url),
    { status: 303 }
  );
}
