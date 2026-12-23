"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Member = { user_id:string; display_name:string; biography:string; avatar_path:string|null; contribution_count:number; contributor_badge:string|null };
type Contribution = { id:string; category:string; rating:number; headline:string; body:string; created_at:string; reviewed_people?:{public_first_name:string;town:string;public_slug:string}|null };
type ReceivedReview = {id:string;category:string;rating:number;headline:string;body:string;created_at:string;reviewer_display_name:string|null;reviewer_is_anonymous:boolean};

export default function MemberPublicPage() {
  const params = useParams<{slug:string}>();
  const [member,setMember] = useState<Member|null>(null);
  const [reviews,setReviews] = useState<Contribution[]>([]);
  const [receivedProfile,setReceivedProfile] = useState<{id:string;public_slug:string;public_first_name:string;town:string}|null>(null);
  const [receivedReviews,setReceivedReviews] = useState<ReceivedReview[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  useEffect(()=>{
    let active=true;
    async function load(){
      const supabase=createClient();
      const {data,error:profileError}=await supabase.rpc("get_member_public_profile",{p_slug:params.slug});
      const found=Array.isArray(data)?data[0]:data;
      if(profileError||!found){if(active){setError("We couldn't find that member profile.");setLoading(false);}return;}
      const {data:linkedProfile}=await supabase.from("reviewed_people").select("id,public_slug,public_first_name,town").eq("member_match_id",found.user_id).eq("publication_status","approved").limit(1).maybeSingle();
      const {data:received}=linkedProfile?await supabase.from("reviews").select("id,category,rating,headline,body,created_at,reviewer_display_name,reviewer_is_anonymous").eq("person_id",linkedProfile.id).eq("status","approved").order("created_at",{ascending:false}):{data:[]};
      const {data:items,error:reviewError}=await supabase.from("reviews")
        .select("id,category,rating,headline,body,created_at,reviewed_people(public_first_name,town,public_slug)")
        .eq("author_id",found.user_id).eq("status","approved").order("created_at",{ascending:false});
      if(!active)return;
      setMember(found as Member);setReceivedProfile(linkedProfile||null);setReceivedReviews((received||[]) as ReceivedReview[]);setReviews((items||[]) as unknown as Contribution[]);
      if(reviewError)setError("The profile loaded, but some contributions couldn't be retrieved.");
      setLoading(false);
    }
    load();return()=>{active=false;};
  },[params.slug]);
  if(loading)return <main className="profile-page"><div className="profile-page-main">Loading member profile…</div></main>;
  if(!member)return <main className="profile-page"><div className="profile-page-main"><h1>Profile unavailable</h1><p>{error}</p><Link href="/">Back to Trystpilot</Link></div></main>;
  const receivedAverage=receivedReviews.length?receivedReviews.reduce((sum,item)=>sum+item.rating,0)/receivedReviews.length:null;\n  const avatar=member.avatar_path?createClient().storage.from("member-avatars").getPublicUrl(member.avatar_path).data.publicUrl:null;
  return <main className="profile-page">
    <header className="topbar"><Link className="brand" href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" className="brand-logo"/></Link><nav><Link href="/#reviews">Explore</Link></nav><Link className="nav-cta" href="/">Back to home ↗</Link></header>
    <div className="profile-page-main">
      <div className="eyebrow dark">COMMUNITY CONTRIBUTOR</div>
      <section className="profile-page-heading">
        <div className="profile-feature-top"><div className="profile-avatar">{avatar?<img src={avatar} alt=""/>:member.display_name.slice(0,1).toUpperCase()}</div><div className="profile-feature-name"><h1>{member.display_name}</h1><span>Trystpilot member</span></div>{member.contributor_badge&&<span className="claimed-pill">✦ {member.contributor_badge}</span>}</div>
        {member.biography&&<p>{member.biography}</p>}
        <div className="profile-page-stats"><div><strong>{member.contribution_count}</strong><span>Approved contributions</span></div><div><strong>{member.contributor_badge||"New member"}</strong><span>Contributor status</span></div></div>
      </section>
      <section className="profile-review-list"><h2>Reviews received</h2>{receivedProfile?<><p>This profile is matched by mobile number. The number is self-declared and is not independently verified.</p><div className="profile-page-stats"><div><strong>{receivedAverage===null?"—":receivedAverage.toFixed(1)+"/5"}</strong><span>Average rating</span></div><div><strong>{receivedReviews.length}</strong><span>Approved reviews</span></div></div>{receivedReviews.length?receivedReviews.map(item=><article className="profile-review-item" key={item.id}><div className="review-item-top"><span>{item.category}</span><span>{item.rating}/5 · {new Date(item.created_at).toLocaleDateString("en-GB")}</span></div><h3>{item.headline}</h3><p>{item.body}</p><small>{item.reviewer_is_anonymous||!item.reviewer_display_name?"Anonymous reviewer":item.reviewer_display_name}</small></article>):<p>No approved reviews received yet.</p>}<p><Link href={"/profile/"+receivedProfile.public_slug}>Open full received-review profile ↗</Link></p></>:<p>No review profile has been matched to this member yet.</p>}</section>
      <section className="profile-review-list"><h2>Reviews given</h2><p>These are approved reviews this member has written about other people. They do not contribute to this member’s own rating.</p>
        {reviews.length?reviews.map(item=><article className="profile-review-item" key={item.id}><div className="review-item-top"><span>{item.category}</span><span>{item.rating}/5 · {new Date(item.created_at).toLocaleDateString("en-GB")}</span></div><h3>{item.headline}</h3><p>{item.body}</p>{item.reviewed_people&&<small>Review about <Link href={"/profile/"+item.reviewed_people.public_slug}>{item.reviewed_people.public_first_name} · {item.reviewed_people.town}</Link></small>}</article>):<p>No approved contributions yet.</p>}
      </section>
      {error&&<p className="sample-note">{error}</p>}
      <p className="sample-note">A contributor badge reflects the number of approved reviews written, not the ratings received. Mobile numbers and account contact details are never displayed.</p>
    </div>
  </main>;
}
