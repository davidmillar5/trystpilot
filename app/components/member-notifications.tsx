"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Notification = {
  id: string;
  notification_type: string;
  title: string;
  message: string;
  href: string;
  created_at: string;
  read_at: string | null;
};

const timeLabel = (value: string) => {
  const date = new Date(value);
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

export default function MemberNotifications() {
  const [supabase] = useState(() => createClient());
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const unread = items.filter(item => !item.read_at).length;

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data, error } = await supabase.from("member_notifications")
      .select("id,notification_type,title,message,href,created_at,read_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);
    if (!error) setItems((data || []) as Notification[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => { void load(); }, 30000);
    return () => window.clearInterval(interval);
  }, [load]);

  async function markRead(id: string) {
    const { error } = await supabase.rpc("member_mark_notification_read", { p_notification_id: id });
    if (!error) setItems(current => current.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
  }

  async function markAllRead() {
    setBusy(true);
    const { error } = await supabase.rpc("member_mark_all_notifications_read");
    if (!error) {
      const now = new Date().toISOString();
      setItems(current => current.map(item => ({ ...item, read_at: item.read_at || now })));
    }
    setBusy(false);
  }

  return <div className="member-notifications">
    <button className={"notification-bell" + (open ? " is-open" : "")} type="button"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {unread > 0 && <span className="notification-count">{unread > 9 ? "9+" : unread}</span>}
    </button>
    {open && <section className="notification-popover" aria-label="Your notifications">
      <div className="notification-heading"><div><strong>Notifications</strong><span>{unread ? `${unread} unread` : "You're all caught up"}</span></div>
        {unread > 0 && <button type="button" onClick={() => void markAllRead()} disabled={busy}>{busy ? "Saving…" : "Mark all read"}</button>}
      </div>
      <div className="notification-list">
        {loading ? <p className="notification-empty">Loading notifications…</p> :
          items.length ? items.map(item => <Link href={item.href || "/account"} key={item.id}
            className={"notification-item" + (item.read_at ? "" : " unread")}
            onClick={() => { void markRead(item.id); setOpen(false); }}>
            <span className="notification-dot" />
            <span className="notification-copy"><strong>{item.title}</strong><span>{item.message}</span><small>{timeLabel(item.created_at)}</small></span>
          </Link>) : <p className="notification-empty">You don't have any notifications yet. We'll let you know when there's activity on your account.</p>}
      </div>
      <Link className="notification-footer" href="/account" onClick={() => setOpen(false)}>View your account ↗</Link>
    </section>}
  </div>;
}
