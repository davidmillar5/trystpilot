import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
type Review={id:string;category:string;rating:number;headline:string;body:string;status:string;created_at:string;person_id:string};
type Person={id:string;public_first_name:string;town:string};
type Report={id:string;reason:string;details:string|null;status:string;review_id:string|null;person_id:string|null};
type Claim={id:string;status:string;created_at:string;person_id:string;claimant_id:string};
export default async function AdminDashboard({searchParams}:{searchParams?:{notice?:string}}){
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user) redirect("/admin/login");
 const {data:role}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle(); if(!role) redirect("/admin/login?error=unauthorised");
 const [a,b,c,d]=await Promise.all([db.from("reviews").select("id,category,rating,headline,body,status,created_at,person_id").order("created_at").limit(100),db.from("reviewed_people").select("id,public_first_name,town").limit(500),db.from("reports").select("id,reason,details,status,review_id,person_id").order("created_at").limit(100),db.from("profile_claims").select("id,status,created_at,person_id,claimant_id").order("created_at").limit(100)]);
 const reviews=(a.data||[]) as Review[], people=(b.data||[]) as Person[], reports=(c.data||[]) as Report[], claims=(d.data||[]) as Claim[]; const names=new Map(people.map(p=>[p.id,p]));
 const pending=reviews.filter(x=>x.status==="pending"), open=reports.filter(x=>["open","investigating"].includes(x.status)), waiting=claims.filter(x=>x.status==="pending");
 const section=(title:string,description:string,count:number,children:React.ReactNode)=><section className="admin-panel"><div className="admin-panel-heading"><div><h2>{title}</h2><p>{description}</p></div><span className="queue-count">{count} pending</span></div>{children}</section>;
 return <main className="admin-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot"/></Link><div><span className="admin-label">SECURE ADMIN · {role.role.toUpperCase()}</span><form action="/api/admin/logout" method="post"><button type="submit">Sign out</button></form></div></header><div className="admin-main"><div className="admin-welcome"><div><div className="eyebrow dark">MODERATION WORKSPACE</div><h1>Community<br/><em>overview.</em></h1></div><p>Signed in as {user.email}. Only authorised staff can access this workspace.</p></div>{searchParams?.notice&&<p role="status" className="portal-note">{searchParams.notice}</p>}<div className="admin-metrics"><article><span>Pending reviews</span><strong>{pending.length}</strong><small>Awaiting moderation</small></article><article><span>Open reports</span><strong>{open.length}</strong><small>Require attention</small></article><article><span>Profile claims</span><strong>{waiting.length}</strong><small>Awaiting review</small></article><article><span>Published reviews</span><strong>{reviews.filter(x=>x.status==="approved").length}</strong><small>Currently approved</small></article></div>
 PLACEHOLDER
 </div></main>;
}