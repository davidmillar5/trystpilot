import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import StaffDashboard from "@/app/components/staff-dashboard";
export const dynamic = "force-dynamic";
export default async function AdminPage({searchParams}:{searchParams?:{notice?:string}}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) redirect("/admin/login");
 const {data:access}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(access?.role!=="admin") redirect("/manager");
 return <StaffDashboard role="admin" isAdmin email={user.email||"Administrator"} notice={searchParams?.notice}/>;
}
