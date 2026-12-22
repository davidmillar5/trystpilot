"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type OwnedProfile = {
  id: string;
  public_first_name: string;
  town: string;
  biography: string | null;
  interests: string[] | null;
  avatar_path: string | null;
  social_links: Record<string, string> | null;
};

export default function ClaimedProfileEditor() {
  const [profile, setProfile] = useState<OwnedProfile | null>(null);
  const [dob, setDob] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [instagram, setInstagram] = useState("");
  const [website, setWebsite] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setMessage("Please sign in to manage a claimed profile."); return; }
      const { data, error } = await supabase.from("reviewed_people")
        .select("id,public_first_name,town,biography,interests,avatar_path,social_links")
        .eq("claimed_by", user.id).eq("claim_status", "claimed").maybeSingle();
      if (error) { setMessage(error.message); return; }
      if (!data) { setMessage("There isn't an approved claimed profile linked to your account yet."); return; }
      setProfile(data as OwnedProfile);
      setBio(data.biography || "");
      setInterests((data.interests || []).join(", "));
      setInstagram(data.social_links?.Instagram || "");
      setWebsite(data.social_links?.Website || "");
      const { data: privateData } = await supabase.from("reviewed_person_profile_private")
        .select("date_of_birth").eq("person_id", data.id).maybeSingle();
      if (privateData?.date_of_birth) setDob(privateData.date_of_birth);
    }
    load();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      const links: Record<string, string> = {};
      if (instagram.trim()) links.Instagram = instagram.trim();
      if (website.trim()) links.Website = website.trim();
      const parsedInterests = interests.split(",").map(value => value.trim()).filter(Boolean);
      const { error } = await supabase.rpc("update_claimed_profile", {
        p_person_id: profile.id,
        p_date_of_birth: dob,
        p_biography: bio,
        p_interests: parsedInterests,
        p_social_links: links
      });
      if (error) throw error;
      if (photo) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 5 * 1024 * 1024) {
          throw new Error("Choose a JPG, PNG or WebP image no larger than 5 MB.");
        }
        const path = profile.id + "/" + Date.now() + "-" + photo.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const { error: uploadError } = await supabase.storage.from("claimed-profile-photos").upload(path, photo, { upsert: false, contentType: photo.type });
        if (uploadError) throw uploadError;
        const { error: photoError } = await supabase.from("reviewed_people").update({ avatar_path: path, profile_updated_at: new Date().toISOString() }).eq("id", profile.id);
        if (photoError) throw photoError;
        setProfile({ ...profile, avatar_path: path });
      }
      setMessage("Your profile has been saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "We couldn't save your profile.");
    } finally { setBusy(false); }
  }

  return (
    <main className="portal-page">
      <header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/">Back to home ↗</Link></header>
      <section className="portal-card portal-wide">
        <div className="eyebrow dark">YOUR PUBLIC PROFILE</div><h1>Make it<br/><em>yours.</em></h1>
        {profile ? <p>Editing the public profile for {profile.public_first_name} in {profile.town}. Your date of birth and contact details are private; only your calculated age is displayed.</p> : <p>{message || "Loading your claimed profile…"}</p>}
        {profile && <form onSubmit={save}>
          <label>Date of birth<input type="date" value={dob} onChange={e => setDob(e.target.value)} required /></label>
          <label>Short bio<textarea rows={4} maxLength={500} value={bio} onChange={e => setBio(e.target.value)} placeholder="Up to 500 characters" /></label>
          <label>Interests and hobbies<input value={interests} onChange={e => setInterests(e.target.value)} placeholder="e.g. hiking, cooking, live music" /></label>
          <label>Instagram link (optional)<input type="url" value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="https://…" /></label>
          <label>Website or other social link (optional)<input type="url" value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://…" /></label>
          <label>Profile photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setPhoto(e.target.files?.[0] || null)} /></label>
          <div className="privacy-reminder">Your full date of birth, email address and mobile number are never shown publicly. Your age is calculated from your date of birth. Keep your bio and interests free of private contact details.</div>
          {message && <p className="portal-note" role="status">{message}</p>}
          <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Saving…" : "Save public profile"} ↗</button>
        </form>}
        <p className="portal-note">You can only use this editor after your profile claim has been approved.</p>
      </section>
    </main>
  );
}
