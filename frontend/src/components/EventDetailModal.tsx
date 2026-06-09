import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

interface CalendarEvent {
  id:               string;
  title:            string;
  starts_at:        Date;
  duration_minutes: number;
  meetingId:        string;
  role:             "host" | "invited";
}

interface MeetingInvitee {
  id:        string;
  status:    "pending" | "accepted" | "declined";
  recipient: { id: string; name: string; avatar_url: string | null };
}

interface Props {
  event:   CalendarEvent;
  rect:    DOMRect;
  onClose: () => void;
}

const STATUS_STYLE: Record<MeetingInvitee["status"], string> = {
  accepted: "bg-emerald-500/20 text-emerald-300",
  pending:  "bg-yellow-500/20 text-yellow-300",
  declined: "bg-red-500/20 text-red-400",
};

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

const POPOVER_W = 288;
const POPOVER_MAX_H = 480;

export default function EventDetailModal({ event, rect, onClose }: Props) {
  const navigate = useNavigate();
  const [invitees, setInvitees] = useState<MeetingInvitee[]>([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    api.get<MeetingInvitee[]>(`/meetings/${event.meetingId}/invites`)
      .then(setInvitees)
      .finally(() => setLoading(false));
  }, [event.meetingId]);

  let left = rect.right + 8;
  if (left + POPOVER_W > window.innerWidth - 8) left = rect.left - POPOVER_W - 8;
  left = Math.max(8, left);

  let top = rect.top;
  if (top + POPOVER_MAX_H > window.innerHeight - 8) top = Math.max(8, window.innerHeight - POPOVER_MAX_H - 8);

  const dateStr = event.starts_at.toLocaleDateString([], {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
  const timeStr = event.starts_at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 bg-slate-800 rounded-xl shadow-2xl border border-slate-700 flex flex-col overflow-hidden"
        style={{ left, top, width: POPOVER_W, maxHeight: POPOVER_MAX_H }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-4 pt-4 pb-3 border-b border-slate-700 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${event.role === "host" ? "bg-blue-500" : "bg-emerald-500"}`} />
            <h2 className="text-sm font-semibold truncate">{event.title}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg leading-none ml-2 shrink-0">×</button>
        </div>

        <div className="px-4 py-3 space-y-1 shrink-0 border-b border-slate-700/60">
          <div className="text-xs text-slate-300">{dateStr}</div>
          <div className="text-xs text-slate-300">{timeStr} · {formatDuration(event.duration_minutes)}</div>
          <div className="text-xs text-slate-500">{event.role === "host" ? "You are hosting" : "You are invited"}</div>
        </div>

        <div className="px-4 pt-3 pb-1 shrink-0">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Invitees</p>
        </div>

        <div className="overflow-y-auto px-4 pb-3 space-y-2 flex-1">
          {loading && <p className="text-xs text-slate-500 py-1">Loading…</p>}
          {!loading && invitees.length === 0 && <p className="text-xs text-slate-500 py-1">No invitees.</p>}
          {invitees.map((inv) => (
            <div key={inv.id} className="flex items-center gap-2">
              {inv.recipient.avatar_url
                ? <img src={inv.recipient.avatar_url} className="w-6 h-6 rounded-full shrink-0" />
                : <div className="w-6 h-6 rounded-full bg-slate-600 flex items-center justify-center text-xs shrink-0">{inv.recipient.name[0]}</div>
              }
              <span className="flex-1 text-xs truncate">{inv.recipient.name}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${STATUS_STYLE[inv.status]}`}>
                {inv.status}
              </span>
            </div>
          ))}
        </div>

        <div className="px-4 py-3 border-t border-slate-700 shrink-0">
          <button
            onClick={() => navigate(`/meeting/${event.meetingId}`)}
            className="w-full bg-blue-600 hover:bg-blue-700 py-1.5 rounded-lg text-xs font-medium"
          >
            Join meeting
          </button>
        </div>
      </div>
    </>
  );
}
