"use client";

import type { FormEvent } from "react";

export default function MemberAccountActions({
  userId,
  status
}: {
  userId: string;
  status: "active" | "suspended";
}) {
  function confirmAction(event: FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = submitter?.value;
    const message = action === "delete"
      ? "Permanently delete this member account? Their private profile and account access will be deleted. Published reviews will remain visible but will be anonymised. This cannot be undone."
      : action === "suspend"
        ? "Suspend this member's account? They will be prevented from signing in and their active sessions will be revoked."
        : "Reinstate this member's account and allow them to sign in again?";
    if (!window.confirm(message)) event.preventDefault();
  }

  return (
    <details className="member-account-management">
      <summary>Manage account</summary>
      <form className="member-account-actions" action="/api/admin/members" method="post" onSubmit={confirmAction}>
      <input type="hidden" name="user_id" value={userId} />
      <label>
        Reason (required for the audit record)
        <textarea name="reason" minLength={10} maxLength={1000} required rows={2} placeholder="Record the reason for this action…" />
      </label>
      <div className="admin-actions">
        {status === "active"
          ? <button type="submit" name="action" value="suspend">Suspend account</button>
          : <button type="submit" name="action" value="reinstate">Reinstate account</button>}
        <button className="danger-btn" type="submit" name="action" value="delete">Permanently delete</button>
      </div>
      </form>
    </details>
  );
}
