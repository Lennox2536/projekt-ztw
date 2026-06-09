import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../lib/api";
import type { Meeting, Invite } from "../types";
import EventDetailModal from "../components/EventDetailModal";

type View = "month" | "week" | "day";

interface CalendarEvent {
  id:               string;
  title:            string;
  starts_at:        Date;
  duration_minutes: number;
  meetingId:        string;
  role:             "host" | "invited";
}

function toEvents(meetings: Meeting[], invites: Invite[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const m of meetings) {
    if (m.starts_at) events.push({
      id: m.id, title: m.title, starts_at: new Date(m.starts_at),
      duration_minutes: m.duration_minutes ?? 60, meetingId: m.id, role: "host",
    });
  }
  for (const inv of invites) {
    if (inv.status === "accepted" && inv.meeting.starts_at)
      events.push({
        id: inv.id, title: inv.meeting.title, starts_at: new Date(inv.meeting.starts_at),
        duration_minutes: inv.meeting.duration_minutes ?? 60, meetingId: inv.meeting.id, role: "invited",
      });
  }
  return events;
}

interface PositionedEvent extends CalendarEvent {
  col:       number;
  totalCols: number;
}

function layoutEvents(events: CalendarEvent[]): PositionedEvent[] {
  if (events.length === 0) return [];

  const sorted = [...events].sort((a, b) => {
    const d = a.starts_at.getTime() - b.starts_at.getTime();
    return d !== 0 ? d : b.duration_minutes - a.duration_minutes;
  });

  const cols: CalendarEvent[][] = [];
  const colMap = new Map<string, number>();

  for (const ev of sorted) {
    const evEnd = ev.starts_at.getTime() + ev.duration_minutes * 60_000;
    let placed = false;
    for (let c = 0; c < cols.length; c++) {
      const hasConflict = cols[c].some((x) => {
        const xEnd = x.starts_at.getTime() + x.duration_minutes * 60_000;
        return ev.starts_at.getTime() < xEnd && x.starts_at.getTime() < evEnd;
      });
      if (!hasConflict) { cols[c].push(ev); colMap.set(ev.id, c); placed = true; break; }
    }
    if (!placed) { cols.push([ev]); colMap.set(ev.id, cols.length - 1); }
  }

  return sorted.map((ev) => {
    const evEnd = ev.starts_at.getTime() + ev.duration_minutes * 60_000;
    const col = colMap.get(ev.id)!;
    let maxCol = col;
    for (const other of sorted) {
      if (other.id === ev.id) continue;
      const otherEnd = other.starts_at.getTime() + other.duration_minutes * 60_000;
      if (ev.starts_at.getTime() < otherEnd && other.starts_at.getTime() < evEnd)
        maxCol = Math.max(maxCol, colMap.get(other.id)!);
    }
    return { ...ev, col, totalCols: maxCol + 1 };
  });
}

const HOUR_HEIGHT = 56;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS  = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function startOfDay(d: Date) { const r = new Date(d); r.setHours(0,0,0,0); return r; }
function startOfWeek(d: Date) { const r = startOfDay(d); r.setDate(r.getDate() - r.getDay()); return r; }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function addDays(d: Date, n: number) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function sameDay(a: Date, b: Date) { return a.toDateString() === b.toDateString(); }
function fmt(d: Date) { return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }

function EventPill({ ev, onClick }: { ev: CalendarEvent; onClick: (e: React.MouseEvent<HTMLDivElement>) => void }) {
  return (
    <div
      onClick={onClick}
      className={`text-xs px-1.5 py-0.5 rounded truncate cursor-pointer ${
        ev.role === "host" ? "bg-blue-600 text-white" : "bg-emerald-600 text-white"
      }`}
      title={`${ev.title} — ${fmt(ev.starts_at)}`}
    >
      {fmt(ev.starts_at)} {ev.title}
    </div>
  );
}

export default function CalendarPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [view,     setView]     = useState<View>("week");
  const [cursor,   setCursor]   = useState(new Date());
  const [events,   setEvents]   = useState<CalendarEvent[]>([]);
  const [selected, setSelected] = useState<{ event: CalendarEvent; rect: DOMRect } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      api.get<Meeting[]>("/meetings"),
      api.get<Invite[]>("/invites"),
    ]).then(([meetings, invites]) => setEvents(toEvents(meetings, invites)));
  }, []);

  useEffect(() => {
    if (!scrollRef.current || view === "month") return;
    const hour = Math.max(7, new Date().getHours() - 1);
    scrollRef.current.scrollTop = hour * HOUR_HEIGHT;
  }, [view, cursor]);

  function eventsOn(day: Date) { return events.filter((e) => sameDay(e.starts_at, day)); }

  // ── Month view ──────────────────────────────────────────────────────────────
  function MonthView() {
    const first = startOfMonth(cursor);
    const start = startOfWeek(first);
    const cells: Date[] = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const today = new Date();

    return (
      <div className="flex-1 overflow-auto">
        <div className="grid grid-cols-7 border-b border-slate-700">
          {DAYS.map((d) => <div key={d} className="py-2 text-center text-xs text-slate-400 font-medium">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 flex-1">
          {cells.map((day, i) => {
            const inMonth = day.getMonth() === cursor.getMonth();
            const isToday = sameDay(day, today);
            return (
              <div key={i} className={`min-h-[90px] border-b border-r border-slate-700/50 p-1.5 ${!inMonth ? "opacity-30" : ""}`}>
                <div className={`text-xs mb-1 w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-blue-600 text-white" : "text-slate-400"}`}>
                  {day.getDate()}
                </div>
                <div className="space-y-0.5">
                  {eventsOn(day).map((ev) => <EventPill key={ev.id} ev={ev} onClick={(e) => setSelected({ event: ev, rect: e.currentTarget.getBoundingClientRect() })} />)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Week view ───────────────────────────────────────────────────────────────
  function WeekView() {
    const weekStart = startOfWeek(cursor);
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const today = new Date();
    const totalHeight = 24 * HOUR_HEIGHT;

    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="grid grid-cols-[48px_repeat(7,1fr)] border-b border-slate-700 shrink-0">
          <div />
          {days.map((d, i) => (
            <div key={i} className="py-2 text-center text-xs text-slate-400">
              <div>{DAYS[d.getDay()]}</div>
              <div className={`mx-auto mt-0.5 w-7 h-7 flex items-center justify-center rounded-full text-sm font-medium ${sameDay(d, today) ? "bg-blue-600 text-white" : ""}`}>
                {d.getDate()}
              </div>
            </div>
          ))}
        </div>

        <div ref={scrollRef} className="flex overflow-auto flex-1">
          <div className="w-12 shrink-0 relative" style={{ height: totalHeight }}>
            {HOURS.map((h) => (
              <div key={h} className="absolute right-2 text-xs text-slate-500 select-none" style={{ top: h * HOUR_HEIGHT - 8 }}>
                {h === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>

          <div className="flex flex-1 border-l border-slate-700/30">
            {days.map((d, di) => (
              <div key={di} className="flex-1 relative border-r border-slate-700/30" style={{ height: totalHeight }}>
                {HOURS.map((h) => (
                  <div key={h} className="absolute w-full border-t border-slate-700/20" style={{ top: h * HOUR_HEIGHT }} />
                ))}
                {layoutEvents(eventsOn(d)).map((ev) => {
                  const startMin = ev.starts_at.getHours() * 60 + ev.starts_at.getMinutes();
                  const top    = (startMin / 60) * HOUR_HEIGHT;
                  const height = Math.max((ev.duration_minutes / 60) * HOUR_HEIGHT, 20);
                  const pct    = 100 / ev.totalCols;
                  return (
                    <div
                      key={ev.id}
                      onClick={(e) => setSelected({ event: ev, rect: e.currentTarget.getBoundingClientRect() })}
                      title={`${ev.title} — ${fmt(ev.starts_at)}`}
                      className={`absolute rounded px-1.5 py-0.5 text-xs cursor-pointer overflow-hidden ${
                        ev.role === "host" ? "bg-blue-600 text-white" : "bg-emerald-600 text-white"
                      }`}
                      style={{
                        top, height,
                        left:  `calc(${ev.col * pct}% + 2px)`,
                        width: `calc(${pct}% - 4px)`,
                      }}
                    >
                      <div className="font-medium truncate">{ev.title}</div>
                      {height > 32 && <div className="opacity-80 truncate">{fmt(ev.starts_at)}</div>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Day view ────────────────────────────────────────────────────────────────
  function DayView() {
    const totalHeight = 24 * HOUR_HEIGHT;

    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="grid grid-cols-[48px_1fr] border-b border-slate-700 shrink-0">
          <div />
          <div className="py-2 text-center text-sm font-medium text-slate-300">
            {cursor.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
          </div>
        </div>

        <div ref={scrollRef} className="flex overflow-auto flex-1">
          <div className="w-12 shrink-0 relative border-r border-slate-700/50" style={{ height: totalHeight }}>
            {HOURS.map((h) => (
              <div key={h} className="absolute right-2 text-xs text-slate-500 select-none" style={{ top: h * HOUR_HEIGHT - 8 }}>
                {h === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>

          <div className="flex-1 relative" style={{ height: totalHeight }}>
            {HOURS.map((h) => (
              <div key={h} className="absolute w-full border-t border-slate-700/30" style={{ top: h * HOUR_HEIGHT }} />
            ))}
            {layoutEvents(eventsOn(cursor)).map((ev) => {
              const startMin = ev.starts_at.getHours() * 60 + ev.starts_at.getMinutes();
              const top    = (startMin / 60) * HOUR_HEIGHT;
              const height = Math.max((ev.duration_minutes / 60) * HOUR_HEIGHT, 24);
              const pct    = 100 / ev.totalCols;
              return (
                <div
                  key={ev.id}
                  onClick={(e) => setSelected({ event: ev, rect: e.currentTarget.getBoundingClientRect() })}
                  className={`absolute rounded px-2 py-1 text-sm cursor-pointer overflow-hidden ${
                    ev.role === "host" ? "bg-blue-600 text-white" : "bg-emerald-600 text-white"
                  }`}
                  style={{
                    top, height,
                    left:  `calc(${ev.col * pct}% + 4px)`,
                    width: `calc(${pct}% - 8px)`,
                  }}
                >
                  <div className="font-medium truncate">{ev.title}</div>
                  {height > 40 && <div className="text-xs opacity-80">{fmt(ev.starts_at)}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── Navigation ──────────────────────────────────────────────────────────────
  function prev() {
    const d = new Date(cursor);
    if (view === "month") d.setMonth(d.getMonth() - 1);
    else if (view === "week") d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    setCursor(d);
  }
  function next() {
    const d = new Date(cursor);
    if (view === "month") d.setMonth(d.getMonth() + 1);
    else if (view === "week") d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    setCursor(d);
  }
  function title() {
    if (view === "month") return cursor.toLocaleDateString([], { month: "long", year: "numeric" });
    if (view === "week") {
      const ws = startOfWeek(cursor);
      const we = addDays(ws, 6);
      return `${ws.toLocaleDateString([], { month: "short", day: "numeric" })} – ${we.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return cursor.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }

  return (
    <div className="h-screen bg-slate-900 text-white flex flex-col">
      <header className="flex items-center justify-between px-6 py-3 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate("/dashboard")} className="text-slate-400 hover:text-white text-sm">← Dashboard</button>
          <h1 className="text-lg font-semibold">Calendar</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setCursor(new Date())} className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg">Today</button>
          <button onClick={prev} className="text-slate-400 hover:text-white px-2">‹</button>
          <span className="text-sm font-medium w-52 text-center">{title()}</span>
          <button onClick={next} className="text-slate-400 hover:text-white px-2">›</button>
        </div>
        <div className="flex items-center gap-2">
          {(["day","week","month"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`text-xs px-3 py-1.5 rounded-lg capitalize ${view === v ? "bg-blue-600" : "bg-slate-700 hover:bg-slate-600"}`}
            >
              {v}
            </button>
          ))}
          <div className="flex items-center gap-2 ml-4">
            {user?.avatar_url && <img src={user.avatar_url} className="w-7 h-7 rounded-full" />}
            <button onClick={logout} className="text-xs text-slate-400 hover:text-white">Sign out</button>
          </div>
        </div>
      </header>

      <div className="flex items-center gap-4 px-6 py-2 border-b border-slate-700/50 text-xs text-slate-400 shrink-0">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" /> Hosting</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" /> Invited</span>
      </div>

      {view === "month" && MonthView()}
      {view === "week"  && WeekView()}
      {view === "day"   && DayView()}

      {selected && <EventDetailModal event={selected.event} rect={selected.rect} onClose={() => setSelected(null)} />}
    </div>
  );
}
