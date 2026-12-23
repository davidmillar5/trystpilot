"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import MemberAccountActions from "@/app/components/member-account-actions";

type AdminMember = {
  user_id: string;
  email: string;
  display_name: string | null;
  public_slug: string | null;
  profile_completed_at: string | null;
  joined_at: string;
  banned_until: string | null;
  account_status: "active" | "suspended";
  staff_role: string | null;
};

const date = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default function AdminMemberControls({ members }: { members: AdminMember[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return members;
    return members.filter((member) =>
      [member.display_name, member.email, member.user_id, member.public_slug, member.staff_role]
        .some((value) => value?.toLowerCase().includes(term))
    );
  }, [members, query]);

  return <div>
    <label className="admin-member-search">
      Search members
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Name, email or account ID"
        aria-label="Search members by name, email or account ID"
      />
    </label>
    <p className="admin-search-count">Showing {filtered.length} of {members.length} accounts</p>
    <div className="admin-table">
      {filtered.length ? filtered.map((member) => (
        <article className="admin-inbox-item" key={member.user_id}>
          <div>
            <small>Joined {date(member.joined_at)} · {member.profile_completed_at ? "Profile completed" : "Profile incomplete"}</small>
            <h3>{member.display_name || "Member account"}</h3>
            <p><a href={"mailto:" + member.email}>{member.email}</a></p>
            <p>Account ID: {member.user_id}</p>
            {member.public_slug && <p><Link href={"/profile/" + member.public_slug} target="_blank">Open public profile ↗</Link></p>}
            {member.staff_role && <p>Staff role: {member.staff_role}</p>}
            <span className={member.account_status === "suspended" ? "status-flagged" : "status-pending"}>
              {member.account_status === "suspended" ? "Suspended" : "Active"}
            </span>
          </div>
          <MemberAccountActions userId={member.user_id} status={member.account_status} />
        </article>
      )) : <p className="admin-empty">{members.length ? "No accounts match that search." : "No member accounts are available to manage."}</p>}
    </div>
  </div>;
}
