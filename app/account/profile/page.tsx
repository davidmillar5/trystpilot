"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function AccountProfilePage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [userId, setUserId] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/account/login");
        return;
      }
      const { data, error } = await supabase
        .from("member_profiles")
        .select("avatar_path")
        .eq("id", user.id)
        .single();
      if (!active) return;
      if (error) setMessage("We couldn't load your profile settings. Please try again.");
      else {
        setUserId(user.id);
        setAvatarPath(data.avatar_path || null);
        if (data.avatar_path) {
          const { data: image } = supabase.storage.from("member-avatars").getPublicUrl(data.avatar_path);
          setAvatarUrl(image.publicUrl);
        }
      }
      setLoading(false);
    }
    loadProfile();
    return () => { active = false; };
  }, [router, supabase]);

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setMessage("");
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setMessage("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setMessage("Your image must be 5MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = userId + "/avatar." + extension;
      const { error: uploadError } = await supabase.storage
        .from("member-avatars")
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from("member_profiles")
        .update({ avatar_path: path })
        .eq("id", userId);
      if (updateError) throw updateError;
      const { data } = supabase.storage.from("member-avatars").getPublicUrl(path);
      setAvatarPath(path);
      setAvatarUrl(data.publicUrl + "?v=" + Date.now());
      setMessage("Your profile picture has been updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't upload that image. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAvatar() {
    if (!avatarPath) return;
    setBusy(true);
    setMessage("");
    try {
      const { error: updateError } = await supabase
        .from("member_profiles")
        .update({ avatar_path: null })
        .eq("id", userId);
      if (updateError) throw updateError;
      const { error: removeError } = await supabase.storage.from("member-avatars").remove([avatarPath]);
      if (removeError) throw removeError;
      setAvatarPath(null);
      setAvatarUrl("");
      setMessage("Your profile picture has been removed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't remove that image. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="portal-page">
      <header className="portal-header">
        <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
        <Link href="/">Back to home ↗</Link>
      </header>
      <section className="portal-card">
        <div className="eyebrow dark">MEMBER ACCOUNT</div>
        <h1>Your profile<br/><em>picture.</em></h1>
        <p>Add a picture if you'd like other members to recognise you. This is completely optional — you can use Trystpilot without uploading one.</p>
        {loading ? <p className="portal-note">Loading your profile…</p> : (
          <>
            <div style={{display:"flex",alignItems:"center",gap:18,margin:"24px 0"}}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="Your current profile picture" style={{width:104,height:104,borderRadius:"50%",objectFit:"cover",border:"1px solid #e9e1ec"}} />
              ) : (
                <div aria-label="No profile picture selected" style={{width:104,height:104,borderRadius:"50%",display:"grid",placeItems:"center",background:"#eee6f3",color:"#6d4387",fontSize:34}}>＋</div>
              )}
              <div style={{fontSize:12,color:"#796d80",lineHeight:1.7}}>{avatarUrl ? "Your optional profile picture is saved." : "No picture added. Your account will use the standard placeholder."}</div>
            </div>
            <label style={{display:"block",fontSize:12,fontWeight:600,marginTop:20}}>
              {avatarPath ? "Choose a different picture" : "Upload a profile picture"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={busy} style={{display:"block",width:"100%",marginTop:10,fontSize:12}} />
            </label>
            <p className="portal-note">JPG, PNG or WebP. Maximum file size: 5MB. Please use a picture you have the right to share. Avoid intimate, explicit or identifying images of anyone else.</p>
            {avatarPath && <button className="primary-btn full" type="button" onClick={removeAvatar} disabled={busy} style={{background:"#eee6f3",color:"#4b3158"}}>Remove profile picture</button>}
            {message && <p className="portal-note" role="status">{busy ? "Saving…" : message}</p>}
          </>
        )}
        <div className="portal-links"><Link href="/">Return to Trystpilot</Link></div>
      </section>
    </main>
  );
}
