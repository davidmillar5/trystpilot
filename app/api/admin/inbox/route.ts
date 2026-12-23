import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request:NextRequest){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.redirect(new URL("/admin/login",request.url));
 const {data:role}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(!role||!["admin","manager","moderator"].includes(role.role))return NextResponse.json({error:"Not authorised"},{status:403});
 const form=await request.formData();
 const type=String(form.get("type")||"");
 const id=String(form.get("id")||"");
 const status=String(form.get("status")||"");
 const notes=String(form.get("admin_notes")||"").trim();
 if(!/^[0-9a-f-]{36}$/i.test(id)||notes.length>3000)return NextResponse.json({error:"Invalid request"},{status:400});
 const table=type==="contact"?"contact_messages":type==="recovery"?"account_recovery_requests":null;
 const allowed=type==="contact"?["new","in_progress","resolved","spam"]:type==="recovery"?["new","reviewing","awaiting_information","resolved","declined"]:[];
 if(!table||!allowed.includes(status))return NextResponse.json({error:"Invalid action"},{status:400});
 const updates:any={status,admin_notes:notes||null,assigned_to:user.id,updated_at:new Date().toISOString()};
 if(status==="resolved")updates.resolved_at=new Date().toISOString();
 if(status!=="resolved")updates.resolved_at=null;
 const {error}=await db.from(table).update(updates).eq("id",id);
 if(error)return NextResponse.redirect(new URL("/admin?notice="+encodeURIComponent("Could not save this update: "+error.message),request.url),{status:303});
 const destination=role.role==="admin"?"/admin":"/manager";
 return NextResponse.redirect(new URL(destination+"?notice=Inbox%20updated",request.url),{status:303});
}
