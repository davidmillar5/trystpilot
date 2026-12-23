import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import StaffDashboard from "@/app/components/staff-dashboard";
export const dynamic = "force-dynamic";
export default async function ManagerPage({searchParams}:{searchParams?:{notice?:string}}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) redirect("/admin/login");
 const {data:access}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(!access||!["admin","manager","moderator"].includes(access.role)) redirect("/admin/login?error=unauthorised");
 return <StaffDashboard role={access.role} isAdmin={access.role==="admin"} email={user.email||"Staff member"} notice={searchParams?.notice}/>;
}
