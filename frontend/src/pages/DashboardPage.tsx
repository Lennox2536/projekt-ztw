import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import type { Meeting, Invite } from "../types";
import InviteModal from "../components/InviteModal";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [meetings,     setMeetings]     = useState<Meeting[]>([]);
  const [invites,      setInvites]      = useState<Invite[]>([]);
  const [copied,       setCopied]       = useState<string | null>(null);
  const [showInvite,   setShowInvite]   = useState(false);
  const [page,         setPage]         = useState(1);
  const [totalPages,   setTotalPages]   = useState(1);

  function load(p = page) {
    api.get<{ meetings: Meeting[]; meta: { page: number; total_pages: number } }>(`/meetings?page=${p}`)
      .then((r) => { setMeetings(r.meetings); setTotalPages(r.meta.total_pages); });
    api.get<Invite[]>("/invites").then(setInvites);
  }

  useEffect(() => { load(page); }, [page]);

  async function respondInvite(id: string, action: "accept" | "decline") {
    await api.patch(`/invites/${id}/${action}`, {});
    load(page);
  }

  function copyLink(meetingId: string) {
    navigator.clipboard.writeText(`${window.location.origin}/meeting/${meetingId}`);
    setCopied(meetingId);
    setTimeout(() => setCopied(null), 2000);
  }

  const pendingInvites  = invites.filter((i) => i.status === "pending");
  const acceptedInvites = invites.filter((i) => i.status === "accepted" && i.meeting.status !== "ended");

  return (
    <div className="min-h-screen bg-slate-900 text-white">
    <div className="max-w-2xl mx-auto p-6">
      <header className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold">Meet</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/calendar")} className="text-sm text-slate-400 hover:text-white">
            Calendar
          </button>
          {user?.avatar_url && <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full" />}
          <span className="text-sm text-slate-300">{user?.name}</span>
          <button onClick={logout} className="text-sm text-slate-400 hover:text-white">Sign out</button>
        </div>
      </header>

      {params.get("error") === "access_denied" && (
        <p className="text-red-400 text-sm mb-4">Meeting access denied.</p>
      )}
      {params.get("error") === "kicked" && (
        <p className="text-red-400 text-sm mb-4">You were removed from the meeting by the host.</p>
      )}

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-medium text-slate-400 mb-3">Pending invites</h2>
          <div className="space-y-3">
            {pendingInvites.map((inv) => (
              <div key={inv.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{inv.meeting.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    From {inv.sender.name}
                    {inv.meeting.starts_at && ` · ${new Date(inv.meeting.starts_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => respondInvite(inv.id, "decline")} className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg">
                    Decline
                  </button>
                  <button onClick={() => respondInvite(inv.id, "accept")} className="text-xs bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg">
                    Accept
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming — accepted invites */}
      {acceptedInvites.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-medium text-slate-400 mb-3">Upcoming</h2>
          <div className="space-y-3">
            {acceptedInvites.map((inv) => (
              <div key={inv.id} className="bg-slate-800 rounded-xl p-4 border border-emerald-700/50 flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{inv.meeting.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Hosted by {inv.sender.name}
                    {inv.meeting.starts_at && ` · ${new Date(inv.meeting.starts_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/meeting/${inv.meeting.id}`)}
                  className="text-xs bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg shrink-0"
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* My meetings */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-slate-400">My meetings</h2>
          <button
            onClick={() => setShowInvite(true)}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-1.5 rounded-lg text-sm font-medium"
          >
            + Schedule
          </button>
        </div>
        <div className="space-y-3">
          {meetings.length === 0 && (
            <p className="text-slate-500 text-sm">No meetings yet. Schedule one above.</p>
          )}
          {meetings.map((m) => (
            <div key={m.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">{m.title}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {m.status}
                  {m.starts_at && ` · ${new Date(m.starts_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => copyLink(m.id)} className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg">
                  {copied === m.id ? "Copied!" : "Copy link"}
                </button>
                <button onClick={() => navigate(`/meeting/${m.id}`)} className="text-xs bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg">
                  Join
                </button>
              </div>
            </div>
          ))}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-4">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="text-xs bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg"
            >
              ← Prev
            </button>
            <span className="text-xs text-slate-400">{page} / {totalPages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === totalPages}
              className="text-xs bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg"
            >
              Next →
            </button>
          </div>
        )}
      </section>

      {showInvite && (
        <InviteModal
          onClose={() => setShowInvite(false)}
          onCreated={() => { setPage(1); load(1); }}
        />
      )}
    </div>
    </div>
  );
}
