"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [town, setTown] = useState("");
  const [townSuggestions, setTownSuggestions] = useState<string[]>([]);
  const [townSelected, setTownSelected] = useState(false);
  const [mobile, setMobile] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [hideAge, setHideAge] = useState(false);
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [social, setSocial] = useState({ Instagram: "", Facebook: "", TikTok: "", Snapchat: "", X: "" });
  const [dating, setDating] = useState({ Tinder: "", Bumble: "", Hinge: "", Grindr: "", HER: "", Feeld: "", Other: "" });
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryCount, setGalleryCount] = useState(0);
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [contactRequired, setContactRequired] = useState(false);
  const [emailPrefs, setEmailPrefs] = useState<Record<string, boolean>>({review_received:false,review_approved:false,review_rejected:false,review_removed:false,amendment_approved:false,amendment_declined:false,claim_approved:false,claim_rejected:false,review_response:false});

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/account/login?next=/account"); return; }
      const { data: member } = await supabase.from("member_profiles")
        .select("display_name,public_slug,biography,interests,social_links,dating_links,avatar_path,hide_age,town,email_notification_preferences").eq("id", user.id).maybeSingle();
      const { data: contact } = await supabase.from("member_profile_private")
        .select("mobile_number,date_of_birth").eq("user_id", user.id).maybeSingle();
      const { data: canonicalSlug } = member?.public_slug
        ? await supabase.rpc("get_member_canonical_profile_slug", { p_member_slug: member.public_slug })
        : { data: null };
      const { count } = await supabase.from("member_profile_gallery").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      if (!active) return;
      const links = member?.social_links || {};
      setDisplayName(member?.display_name || user.user_metadata?.display_name || "");
      setTown(member?.town || "");
      setTownSelected(!!member?.town);
      setSlug(canonicalSlug || member?.public_slug || "");
      setBio(member?.biography || "");
      setInterests((member?.interests || []).join(", "));
      setSocial({
        Instagram: links.Instagram || "", Facebook: links.Facebook || "", TikTok: links.TikTok || "",
        Snapchat: links.Snapchat || "", X: links.X || ""
      });
      const datingLinks = member?.dating_links || {};
      setDating({ Tinder: datingLinks.Tinder || "", Bumble: datingLinks.Bumble || "", Hinge: datingLinks.Hinge || "", Grindr: datingLinks.Grindr || "", HER: datingLinks.HER || "", Feeld: datingLinks.Feeld || "", Other: datingLinks.Other || "" });
      setAvatarPath(member?.avatar_path || null);
      setGalleryCount(count || 0);
      setMobile(contact?.mobile_number || user.user_metadata?.mobile_number || "");
      setDateOfBirth(contact?.date_of_birth || "");
      setHideAge(member?.hide_age || false);
      setEmailPrefs({review_received:false,review_approved:false,review_rejected:false,review_removed:false,amendment_approved:false,amendment_declined:false,claim_approved:false,claim_rejected:false,review_response:false,...(member?.email_notification_preferences || {})});
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (town.trim().length < 2 || townSelected) { setTownSuggestions([]); return; }
    const timer = setTimeout(async () => {
      try { const response = await fetch("/api/towns?q=" + encodeURIComponent(town.trim())); const data = await response.json(); setTownSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []); }
      catch { setTownSuggestions([]); }
    }, 400);
    return () => clearTimeout(timer);
  }, [town, townSelected]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setContactRequired(false);
    if (!townSelected || !town.trim()) { setMessage("Please choose your town or city from the suggestions."); setBusy(false); return; }
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("save_member_profile_with_town", {
        p_display_name: displayName.trim(),
        p_mobile_number: mobile.trim(),
        p_biography: bio.trim(),
        p_town: town.trim()
      });
      if (error) throw error;
      setSlug(data);
      const links: Record<string, string> = {};
      for (const [key, value] of Object.entries(social)) {
        const clean = value.trim();
        if (clean) {
          if (!/^https:\/\//i.test(clean)) throw new Error(key + " must start with https://");
          links[key] = clean;
        }
      }
      const parsedInterests = interests.split(",").map(value => value.trim()).filter(Boolean);
      const datingLinkValues: Record<string, string> = {};
      for (const [key, value] of Object.entries(dating)) {
        const clean = value.trim();
        if (clean) {
          if (!clean.startsWith("https://")) throw new Error(key + " dating profile link must start with https://");
          datingLinkValues[key] = clean;
        }
      }
      const { error: detailsError } = await supabase.rpc("save_member_profile_details", {
        p_interests: parsedInterests,
        p_social_links: links,
        p_dating_links: datingLinkValues
      });
      if (detailsError) throw detailsError;
      const { error: privacyError } = await supabase.rpc("save_member_profile_privacy", {
        p_date_of_birth: dateOfBirth || null,
        p_hide_age: hideAge
      });
      if (privacyError) throw privacyError;
      if (avatarFile) {
        if (!["image/jpeg","image/png","image/webp"].includes(avatarFile.type) || avatarFile.size > 5 * 1024 * 1024) {
          throw new Error("Profile picture must be JPG, PNG or WebP and no larger than 5MB.");
        }
        const ext = avatarFile.type === "image/png" ? "png" : avatarFile.type === "image/webp" ? "webp" : "jpg";
        const path = (await supabase.auth.getUser()).data.user!.id + "/avatar." + ext;
        const { error: uploadError } = await supabase.storage.from("member-avatars").upload(path, avatarFile, { upsert: true, contentType: avatarFile.type, cacheControl: "3600" });
        if (uploadError) throw uploadError;
        const { error: avatarError } = await supabase.from("member_profiles").update({ avatar_path: path }).eq("id", (await supabase.auth.getUser()).data.user!.id);
        if (avatarError) throw avatarError;
        setAvatarPath(path); setAvatarFile(null);
      }
      if (galleryFiles.length) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Please sign in again to upload gallery photos.");
        for (const file of galleryFiles) {
          if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
            throw new Error("Each gallery photo must be JPG, PNG or WebP and no larger than 5MB.");
          }
          const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
          const path = user.id + "/" + crypto.randomUUID() + "." + ext;
          const { error: uploadError } = await supabase.storage.from("member-profile-gallery").upload(path, file, { upsert: false, contentType: file.type });
          if (uploadError) throw uploadError;
          const { error: rowError } = await supabase.from("member_profile_gallery").insert({ user_id: user.id, storage_path: path, moderation_status: "pending" });
          if (rowError) throw rowError;
        }
        setGalleryCount(current => current + galleryFiles.length);
        setGalleryFiles([]);
      }
      const { error: preferenceError } = await supabase.from("member_profiles").update({ email_notification_preferences: emailPrefs }).eq("id", (await supabase.auth.getUser()).data.user!.id);
      if (preferenceError) throw preferenceError;
      setMessage("Your profile and notification preferences have been saved. Your mobile number remains private.");
      fetch("/api/onboarding/first-review-invite", { method: "POST" }).catch(() => {});
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "We couldn't save your profile. Please try again.";
      if (errorMessage.includes("CLAIMED_PROFILE_CONTACT_REQUIRED")) {
        setContactRequired(true);
        setMessage("We can’t complete profile setup with this mobile number because it is already associated with a claimed profile. To protect the existing account, please contact Trystpilot so we can review your request.");
      } else {
        setMessage(errorMessage);
      }
    } finally { setBusy(false); }
  }

  if (loading) return <main className="portal-page"><section className="portal-card"><p>Loading your account…</p></section></main>;
  return <main className="portal-page">
    <header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/account">Back to dashboard ↗</Link></header>
    <section className="portal-card portal-wide">
      <div className="eyebrow dark">BUILD YOUR PROFILE</div>
      <h1>Make it<br/><em>your own.</em></h1>
      <p>Add as much or as little as you like. Your town is shown on your public profile and used in search. You can change it whenever you move. Your mobile number remains private; your bio, interests, social links, picture and gallery are optional. Your mobile number is never displayed publicly.</p>
      <form onSubmit={save}>
        <label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={60} autoComplete="nickname" /></label>
        <label>Town or city (public and searchable)<input value={town} onChange={e=>{setTown(e.target.value);setTownSelected(false);}} required autoComplete="off" placeholder="Start typing your town or village" />{townSuggestions.length > 0 && <div className="town-suggestions" role="listbox" aria-label="Town suggestions">{townSuggestions.map(value=><button className="town-suggestion" key={value} type="button" role="option" onClick={()=>{setTown(value);setTownSelected(true);setTownSuggestions([]);}}>{value}</button>)}</div>}<span className="portal-note">Select a suggested UK place. You can change this whenever you move.</span></label>
        <label>Mobile number<input type="tel" value={mobile} onChange={e=>setMobile(e.target.value)} required autoComplete="tel" placeholder="e.g. 07700 900123" /></label>
        <label className="portal-consent"><input type="checkbox" required/><span>I confirm this is my mobile number and understand it will be used privately for review matching.</span></label><p className="portal-note">No SMS is sent at this stage. This self-confirmation is not independent proof of identity or ownership.</p>
        <div className="profile-onboarding-subhead"><h2>Email notifications</h2><p>Choose which account updates we email you about. Your in-account notification bell remains active for all notifications.</p></div>
        {([{key:"review_received",label:"A new review is published on my profile"},{key:"review_approved",label:"My submitted review is approved"},{key:"review_rejected",label:"My submitted review is not approved"},{key:"review_removed",label:"A review I submitted is removed"},{key:"amendment_approved",label:"My review correction or removal request is approved"},{key:"amendment_declined",label:"My review correction or removal request is declined"},{key:"claim_approved",label:"My profile claim is approved"},{key:"claim_rejected",label:"My profile claim is declined"},{key:"review_response",label:"A profile owner responds to a review"}] as const).map(item=><label className="portal-consent" key={item.key}><input type="checkbox" checked={!!emailPrefs[item.key]} onChange={e=>setEmailPrefs(current=>({...current,[item.key]:e.target.checked}))}/><span>{item.label}</span></label>)}
        <div className="profile-onboarding-subhead"><h2>Date of birth</h2><p>Optional. Your age is calculated automatically and your full date of birth is never shown publicly.</p></div>
        <label>Date of birth (optional)<input type="date" value={dateOfBirth} max={new Date().toISOString().slice(0,10)} onChange={e=>setDateOfBirth(e.target.value)} /></label>
        <label className="portal-consent"><input type="checkbox" checked={hideAge} onChange={e=>setHideAge(e.target.checked)} /><span>Hide my age from my public profile</span></label>
        <label>Short bio (optional)<textarea rows={4} maxLength={500} value={bio} onChange={e=>setBio(e.target.value)} placeholder="A little about yourself…" /></label>
        <label>Interests and hobbies (optional)<input value={interests} onChange={e=>setInterests(e.target.value)} placeholder="e.g. travel, cooking, live music" /></label>
        <div className="profile-onboarding-subhead"><h2>Social links</h2><p>All optional. Only add links you’re happy to share publicly.</p></div>
        {(["Instagram","Facebook","TikTok","Snapchat","X"] as const).map(platform => <label key={platform}>{platform} (optional)<input type="url" value={social[platform]} onChange={e=>setSocial(current=>({...current,[platform]:e.target.value}))} placeholder="https://…" /></label>)}
        <div className="profile-onboarding-subhead"><h2>Dating profiles</h2><p>Separate from your social links. Add direct links to dating-app profiles if you want to share them. All optional.</p></div>
        {(["Tinder","Bumble","Hinge","Grindr","HER","Feeld","Other"] as const).map(platform => <label key={platform}>{platform} profile link (optional)<input type="url" value={dating[platform]} onChange={e=>setDating(current=>({...current,[platform]:e.target.value}))} placeholder="https://…" /></label>)}
        <div className="profile-onboarding-subhead"><h2>Profile picture</h2><p>Optional. JPG, PNG or WebP, up to 5MB.</p></div>
        {avatarPath && <p className="portal-note">You already have a profile picture. Choose a new one to replace it.</p>}
        <label>Upload profile picture (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setAvatarFile(e.target.files?.[0] || null)} /></label>
        <div className="profile-onboarding-subhead"><h2>Photo gallery</h2><p>Optional. Photos are checked by moderation before appearing publicly.</p></div>
        <p className="portal-note">{galleryCount} gallery photo{galleryCount===1?"":"s"} currently submitted or approved.</p>
        <label>Add gallery photos (optional)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setGalleryFiles(Array.from(e.target.files || []))} /></label>
        {galleryFiles.length > 0 && <p className="portal-note">{galleryFiles.length} new photo{galleryFiles.length===1?"":"s"} selected.</p>}
        {message && <p className="portal-note" role="status">{message}</p>}
        {contactRequired && <div className="portal-links"><Link href="/contact?topic=claimed-profile-mobile">Submit a contact form for review ↗</Link></div>}
        <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Saving your profile…" : slug ? "Save your profile" : "Create my profile"} ↗</button>
      </form>
      <div className="portal-links">
        {slug && <Link href={"/profile/"+slug}>Preview your profile ↗</Link>}
        <Link href="/">Skip for now</Link>
      </div>
    </section>
  </main>;
}
