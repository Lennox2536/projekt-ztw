export interface User {
  id:         string;
  email:      string;
  name:       string;
  avatar_url: string | null;
}

export interface Meeting {
  id:               string;
  title:            string;
  status:           "scheduled" | "active" | "ended";
  join_token:       string;
  starts_at:        string | null;
  ended_at:         string | null;
  duration_minutes: number;
  host: Pick<User, "id" | "name" | "avatar_url">;
}

export interface Invite {
  id:         string;
  status:     "pending" | "accepted" | "declined";
  sender:     Pick<User, "id" | "name" | "avatar_url">;
  meeting:    Pick<Meeting, "id" | "title" | "status" | "starts_at" | "join_token" | "duration_minutes">;
  created_at: string;
}

// ── Action Cable message shapes ───────────────────────────────────────────────

export type CableMessage =
  | { type: "presence"; event: "joined" | "left";          user_id: string; user_name: string; avatar_url: string | null }
  | { type: "presence"; event: "existing_participants";    participants: { user_id: string; user_name: string; avatar_url: string | null }[] }
  | { type: "offer";          payload: RTCSessionDescriptionInit; from_user_id: string; to_user_id: string }
  | { type: "answer";         payload: RTCSessionDescriptionInit; from_user_id: string; to_user_id: string }
  | { type: "ice_candidate";  payload: RTCIceCandidateInit;       from_user_id: string; to_user_id: string }
  | { type: "screen_sharing"; active: boolean;                    from_user_id: string; to_user_id?: string }
  | { type: "chat"; message: string; user_id: string; user_name: string; sent_at: string }
  | { type: "kicked";        user_id: string }
  | { type: "host_mute_all" }
  | { type: "host_unmute_all" }
  | { type: "meeting_state"; mute_locked: boolean }
  | { type: "meeting_ended" };

export interface IceServer {
  urls:       string | string[];
  username?:  string;
  credential?: string;
}
