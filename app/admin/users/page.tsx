import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminMemberControls from "@/app/components/admin-member-controls";
export const dynamic="force-dynamic";
type AdminMember={user_id:string;email:string;display_name:string|null;public_slug:string|null;profile_completed_at:string|null;joined_at:string;banned_until:string|null;account_status:"active"|"suspended";staff_role:string|null;profile_setup_email_sent_at:string|null;first_review_invite_sent_at:string|null;social_links_email_sent_at:string|null;photo_upload_email_sent_at:string|null;mobile_number:string|null;onboarding_nudge_sent_at:string|null;has_submitted_review:boolean};
type AccountAction={id:string;target_user_id:string|null;target_email:string;target_display_name:string|null;action:string;reason:string;actor_email:string;created_at:string};
const date=(v:string)=>new Date(v).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
export default async function AdminUsersPage(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect("/admin/login");
 const {data:access}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();if(access?.role!=="admin")redirect("/manager");
 const [membersResult,actionsResult]=await Promise.all([db.rpc("admin_list_members_with_status"),db.rpc("admin_list_member_account_actions")]);
 const members=(membersResult.data||[]) as AdminMember[],actions=(actionsResult.data||[]) as AccountAction[];
 return <main className="admin-page"><header className="portal-header"><Link href="/admin"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot"/></Link><div><span className="admin-label">ADMINISTRATION · USERS</span><Link href="/admin">Back to admin dashboard</Link></div></header>
 <div className="admin-main"><div className="admin-welcome"><div><div className="eyebrow dark">ADMINISTRATION</div><h1>User<br/><em>management.</em></h1></div><p>Search and manage member accounts, onboarding emails, account status and audit history in one dedicated workspace.</p></div>
 {membersResult.error&&<p className="portal-note" role="alert">Could not load member accounts: {membersResult.error.message}</p>}
 <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Member accounts</h2><p>Search by name, email or account ID. Onboarding email status and manual email actions are available on each account.</p></div><span className="queue-count">{members.length} users</span></div><AdminMemberControls members={members}/></section>
 <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Account action history</h2><p>Permanent record of suspensions, reinstatements and deletions, including the administrator and reason.</p></div><span className="queue-count">{actions.length} actions</span></div><div className="admin-table">{actions.length?actions.map(a=><article key={a.id}><div><small>{date(a.created_at)} · {a.action.toUpperCase()}</small><h3>{a.target_display_name||"Member account"} · {a.target_email}</h3><p>{a.reason}</p><small>Actioned by {a.actor_email}</small></div><span className="status-flagged">{a.action}</span></article>):<p className="admin-empty">No account actions have been recorded.</p>}</div></section>
 </div></main>;
}