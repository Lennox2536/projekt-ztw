import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import type { User } from "../types";

interface Props {
  onClose:   () => void;
  onCreated: () => void;
}

const DURATIONS = [
  { label: "15 min",  value: 15  },
  { label: "30 min",  value: 30  },
  { label: "1 hour",  value: 60  },
  { label: "2 hours", value: 120 },
];

export default function InviteModal({ onClose, onCreated }: Props) {
  const [users,      setUsers]      = useState<User[]>([]);
  const [query,      setQuery]      = useState("");
  const [selected,   setSelected]   = useState<User[]>([]);
  const [dropOpen,   setDropOpen]   = useState(false);
  const [title,      setTitle]      = useState("");
  const [startsAt,   setStartsAt]   = useState("");
  const [duration,   setDuration]   = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef    = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.get<User[]>("/users").then(setUsers);
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filtered = users.filter(
    (u) =>
      !selected.some((s) => s.id === u.id) &&
      (u.name.toLowerCase().includes(query.toLowerCase()) ||
       u.email.toLowerCase().includes(query.toLowerCase()))
  );

  function addUser(u: User) {
    setSelected((prev) => [...prev, u]);
    setQuery("");
    inputRef.current?.focus();
  }

  function removeUser(id: string) {
    setSelected((prev) => prev.filter((u) => u.id !== id));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected.length || !title.trim() || !startsAt) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/invites", {
        invite: {
          recipient_ids:    selected.map((u) => u.id),
          title:            title.trim(),
          starts_at:        new Date(startsAt).toISOString(),
          duration_minutes: duration,
        },
      });
      onCreated();
      onClose();
    } catch {
      setError("Failed to send invite. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl border border-slate-700">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold">Schedule meeting</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl leading-none">×</button>
        </div>

        <form onSubmit={submit} className="px-6 py-5 space-y-4">

          {/* User picker */}
          <div ref={dropdownRef}>
            <label className="block text-xs text-slate-400 mb-1">Invite</label>
            <div
              className="flex flex-wrap gap-1.5 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 cursor-text min-h-[42px]"
              onClick={() => inputRef.current?.focus()}
            >
              {selected.map((u) => (
                <span key={u.id} className="flex items-center gap-1 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">
                  {u.name}
                  <button type="button" onClick={() => removeUser(u.id)} className="hover:text-blue-200 leading-none">×</button>
                </span>
              ))}
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setDropOpen(true); }}
                onFocus={() => setDropOpen(true)}
                placeholder={selected.length === 0 ? "Search by name or email…" : ""}
                className="flex-1 min-w-[120px] bg-transparent text-sm outline-none placeholder-slate-500"
              />
            </div>
            {dropOpen && filtered.length > 0 && (
              <ul className="mt-1 w-full bg-slate-700 border border-slate-600 rounded-lg shadow-xl max-h-44 overflow-y-auto">
                {filtered.map((u) => (
                  <li
                    key={u.id}
                    onMouseDown={() => addUser(u)}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-slate-600 cursor-pointer"
                  >
                    {u.avatar_url
                      ? <img src={u.avatar_url} className="w-6 h-6 rounded-full" />
                      : <div className="w-6 h-6 rounded-full bg-slate-500 flex items-center justify-center text-xs">{u.name[0]}</div>
                    }
                    <div>
                      <p className="text-sm">{u.name}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Meeting title…"
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Date + time */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Date & time</label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-xs text-slate-400 mb-2">Duration</label>
            <div className="flex gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDuration(d.value)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition ${
                    duration === d.value ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-400 hover:text-white">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selected.length || !title.trim() || !startsAt || submitting}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium"
            >
              {submitting ? "Sending…" : "Send invite"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
