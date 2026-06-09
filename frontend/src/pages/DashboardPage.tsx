import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import type { Meeting } from "../types";

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [title,    setTitle]    = useState("");
  const [creating, setCreating] = useState(false);
  const [copied,   setCopied]   = useState<string | null>(null);

  useEffect(() => {
    api.get<Meeting[]>("/meetings").then(setMeetings);
  }, []);

  async function createMeeting(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const meeting = await api.post<Meeting>("/meetings", { meeting: { title } });
      setMeetings((prev) => [meeting, ...prev]);
      setTitle("");
    } finally {
      setCreating(false);
    }
  }

  function copyLink(meetingId: string) {
    const url = `${window.location.origin}/meeting/${meetingId}`;
    navigator.clipboard.writeText(url);
    setCopied(meetingId);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6 max-w-2xl mx-auto">
      <header className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold">Meet</h1>
        <div className="flex items-center gap-3">
          {user?.avatar_url && (
            <img src={user.avatar_url} alt={user.name} className="w-8 h-8 rounded-full" />
          )}
          <span className="text-sm text-slate-300">{user?.name}</span>
          <button onClick={logout} className="text-sm text-slate-400 hover:text-white">
            Sign out
          </button>
        </div>
      </header>

      {params.get("error") === "access_denied" && (
        <p className="text-red-400 text-sm mb-4">Meeting access denied.</p>
      )}
      {params.get("error") === "kicked" && (
        <p className="text-red-400 text-sm mb-4">You were removed from the meeting by the host.</p>
      )}

      {/* Create meeting */}
      <form onSubmit={createMeeting} className="flex gap-3 mb-8">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Meeting title…"
          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={creating}
          className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
        >
          {creating ? "Creating…" : "New Meeting"}
        </button>
      </form>

      {/* Meeting list */}
      <div className="space-y-3">
        {meetings.length === 0 && (
          <p className="text-slate-500 text-sm">No meetings yet. Create one above.</p>
        )}
        {meetings.map((m) => (
          <div key={m.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium">{m.title}</p>
              <p className="text-xs text-slate-400 mt-0.5">{m.status}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => copyLink(m.id)}
                className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg transition"
              >
                {copied === m.id ? "Copied!" : "Copy link"}
              </button>
              <button
                onClick={() => navigate(`/meeting/${m.id}`)}
                className="text-xs bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-lg transition"
              >
                Join
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
