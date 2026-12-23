"use client";
import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function AdminLoginForm() {
 const router=useRouter(), params=useSearchParams(); const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage("");const db=createClient();const {error}=await db.auth.signInWithPassword({email,password});if(error){setMessage("Sign-in failed. Check your details and try again.");setBusy(false);return;}const {data:{user}}=await db.auth.getUser();const {data:role}=user?await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle():{data:null};if(!role){await db.auth.signOut();setMessage("This account has not been authorised for staff access.");setBusy(false);return;}router.replace(role.role==="admin"?"/admin":"/manager");router.refresh();}
 return <main className="portal-page admin-portal"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot"/></Link><Link href="/">Public website ↗</Link></header><section className="portal-card"><div className="eyebrow dark">STAFF ACCESS</div><h1>Staff<br/><em>sign in.</em></h1><p>Sign in with an authorised manager or administrator account. Ordinary member accounts cannot access moderation tools.</p><form onSubmit={submit}><label>Staff email<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary-btn full" type="submit" disabled={busy}>{busy?"Signing in…":"Staff sign in"}</button></form>{message&&<p role="alert" className="portal-note">{message}</p>}{params.get("error")==="unauthorised"&&<p role="alert" className="portal-note">This account is not authorised for staff access.</p>}<p className="portal-note">Staff access must be assigned securely by the site owner. Registration cannot grant staff permissions.</p></section></main>;
}

export default function AdminLoginPage() {
 return <Suspense fallback={<main className="portal-page"><section className="portal-card">Loading staff sign-in…</section></main>}><AdminLoginForm /></Suspense>;
}
