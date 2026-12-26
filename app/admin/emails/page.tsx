import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import EmailInbox from "@/app/components/email-inbox";
export const dynamic = "force-dynamic";
export default async function AdminEmailsPage(){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user) redirect("/admin/login");
 const {data:access}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(access?.role!=="admin") redirect("/manager");
 return <main className="admin-page">
  <header className="portal-header"><Link href="/admin"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot"/></Link><div><span className="admin-label">ADMINISTRATION · EMAILS</span><Link href="/admin">Back to admin dashboard</Link></div></header>
  <div className="admin-main">
   <div className="admin-welcome"><div><div className="eyebrow dark">ADMINISTRATION</div><h1>Email<br/><em>centre.</em></h1></div><p>Manage incoming messages, sent replies and complete email conversations independently from the main admin dashboard.</p></div>
   <EmailInbox/>
  </div>
 </main>;
}
