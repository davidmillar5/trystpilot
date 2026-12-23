"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function LegacyMemberProfileRedirect() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace("/profile/" + encodeURIComponent(params.slug));
  }, [params.slug, router]);
  return <main className="profile-page"><div className="profile-page-main">Opening the unified profile…</div></main>;
}
