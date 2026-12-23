import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function POST(request:NextRequest){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) return NextResponse.redirect(new URL("/admin/login",request.url));
 const {data:role}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(role?.role!=="admin") return NextResponse.json({error:"Only administrators can assign staff access."},{status:403});
 const form=await request.formData();
 const email=String(form.get("email")||"").trim();
 const access=String(form.get("role")||"");
 if(!email||!["admin","manager"].includes(access)) return NextResponse.json({error:"Invalid staff details."},{status:400});
 const {error}=await db.rpc("admin_set_staff_role",{p_email:email,p_role:access});
 if(error) return NextResponse.redirect(new URL("/admin?notice="+encodeURIComponent(error.message),request.url),{status:303});
 return NextResponse.redirect(new URL("/admin?notice="+encodeURIComponent("Staff access granted to "+email),request.url),{status:303});
}
