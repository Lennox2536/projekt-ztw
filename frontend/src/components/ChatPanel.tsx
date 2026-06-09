import { useEffect, useRef, useState } from "react";

export interface ChatMessage {
  user_id:   string;
  user_name: string;
  message:   string;
  sent_at:   string;
}

interface Props {
  messages:  ChatMessage[];
  currentUserId: string;
  onSend: (message: string) => void;
}

export default function ChatPanel({ messages, currentUserId, onSend }: Props) {
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft("");
  }

  return (
    <div className="flex flex-col w-80 border-l border-slate-700 bg-slate-900">
      <div className="px-4 py-3 border-b border-slate-700 text-sm font-medium text-slate-300">
        Chat
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
        {messages.length === 0 && (
          <p className="text-slate-500 text-xs text-center mt-4">No messages yet</p>
        )}
        {messages.map((m, i) => {
          const isMe = m.user_id === currentUserId;
          return (
            <div key={i} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
              <span className="text-xs text-slate-400 mb-1">
                {isMe ? "You" : m.user_name} · {new Date(m.sent_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
              <div className={`px-3 py-2 rounded-2xl text-sm max-w-[95%] break-words ${
                isMe ? "bg-blue-600 text-white rounded-br-sm" : "bg-slate-700 text-slate-100 rounded-bl-sm"
              }`}>
                {m.message}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="p-3 border-t border-slate-700 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message…"
          className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 px-3 py-2 rounded-lg text-sm"
        >
          Send
        </button>
      </form>
    </div>
  );
}
