# Codebase Overview

## Stack

- **Backend**: Rails 7.2 API mode, PostgreSQL, Redis, Action Cable
- **Frontend**: React 18, TypeScript, Vite
- **Auth**: Google OAuth via Devise + OmniAuth
- **Real-time**: Action Cable (WebSocket) for presence + WebRTC signaling
- **Media**: WebRTC P2P — Rails relays signals only, never touches media

---

## Backend

### Auth

- **Devise + OmniAuth**: Google OAuth only. No email/password.
  `OmniauthCallbacksController` receives the Google callback, upserts the user via
  `User.from_omniauth`, writes `session[:user_id]`, redirects to the frontend.
- **`ApplicationCable::Connection`**: authenticates the WebSocket using the same session
  cookie — no separate token. Rejects the connection if `user_id` is missing or invalid.
- **`ApplicationController`**: every HTTP request goes through `authenticate_user!` which
  reads `session[:user_id]` and sets `@current_user`. Returns 401 if not found.

### Models

- **`User`**: UUID PK, email, name, avatar_url, provider/uid (OAuth). Has many
  `hosted_meetings` (as host) and many `meetings` through `meeting_participants`.
- **`Meeting`**: belongs to a host (User). Has `title`, `status` (scheduled/active/ended),
  `join_token` (random 10-char code), optional `starts_at`. Status starts as `scheduled`,
  flips to `active` when the first participant joins.
- **`MeetingParticipant`**: join table between Meeting and User. Tracks `role`
  (host/participant), `status` (joined/left/kicked), `joined_at`, `left_at`.
  Has `leave!` and `kick!` helpers.

### HTTP API (`/api/v1`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/session` | Returns current user — used on page load to restore auth state |
| DELETE | `/session` | Logout |
| GET | `/meetings` | Host's active/scheduled meetings |
| POST | `/meetings` | Create a meeting |
| GET | `/meetings/:id` | Fetch one meeting |
| POST | `/meetings/:id/end` | Host ends the meeting, broadcasts `meeting_ended` to all subscribers |
| GET | `/ice_servers` | Returns STUN config (Google), plus TURN with HMAC credentials if configured |

### Action Cable — `MeetingChannel`

The heart of the real-time layer. Two responsibilities: **presence** and **WebRTC signaling relay**.

- **`subscribed`**: only calls `stream_from` — no DB work here. Key design: DB errors in
  `subscribed` silently reject the subscription before the client can detect it.
- **`joined`** (called by client from `connected()` callback): writes/updates the
  `MeetingParticipant` row, broadcasts `presence: joined` to everyone in the room.
- **`unsubscribed`**: marks participant as left in DB, broadcasts `presence: left`.
- **`signal`**: relays offer/answer/ICE candidate payloads to everyone else in the room.
  Rails never inspects the SDP — pure relay. Injects `from_user_id` server-side so peers
  can't spoof identity.

---

## Frontend

### Entry & Routing (`App.tsx`, `main.tsx`)

No React StrictMode (intentional — double-invoked effects break WebRTC PC creation and
Action Cable subscriptions). Three routes: `/login`, `/dashboard`, `/meeting/:id`.
Dashboard and Meeting are behind `ProtectedRoute` which checks auth state.

### `AuthContext.tsx`

On mount, calls `GET /api/v1/session`. If 200, user is set. If 401, user is null →
redirected to login. `logout()` calls `DELETE /session` and clears user state. Shared via
context to all components.

### `api.ts`

Thin fetch wrapper. All requests go to `/api/v1`, always send `credentials: include`
(needed for session cookie). Throws `ApiError` with the HTTP status on non-2xx.
Handles 204 (no body) cleanly.

### `useActionCable.ts`

Creates one Action Cable consumer per browser tab (module-level singleton), shared across
the app. Connects to `/cable` which Vite proxies to `ws://backend:3000/cable`.

### `useMediaDevices.ts`

Calls `getUserMedia` with HD video constraints, falls back to unconstrained if that fails.
Exposes `stream`, `toggleAudio`, `toggleVideo`, `stopAll`. Tracks are enabled/disabled
in-place — toggling mute does not renegotiate WebRTC.

### `useWebRTC.ts`

Manages a single `RTCPeerConnection`. Four effects, each with one responsibility:

1. Creates the PC when `localStream` is ready, adds all tracks, sets up `ontrack` /
   `onicecandidate` / `onconnectionstatechange`. Drains any signals that arrived before
   the PC existed.
2. Updates ICE config when server-provided STUN/TURN servers arrive.
3. Sends the offer when `isInitiator` becomes true.
4. `handleSignal` callback — processes incoming offer/answer/ICE, or queues them if PC
   isn't ready yet.

When connection state becomes disconnected/failed/closed, `remoteStream` is cleared so the
frozen last frame doesn't persist.

### `MeetingPage.tsx`

Orchestrates everything. On mount: fetches ICE servers, starts local media, subscribes to
`MeetingChannel`.

**Participant / initiator logic:**
- When another user's `presence: joined` arrives and your own `participants` list was
  empty → you become `isInitiator` → `useWebRTC` sends the offer.
- When you receive any WebRTC signal → add the sender to `participants` (handles the case
  where you joined after their presence was already broadcast).
- When `presence: left` arrives → remove from `participants`, reset `isInitiator`.

### `DashboardPage.tsx`

Lists the current user's hosted meetings (active/scheduled). Create meeting form.
Copy-link button (copies `/meeting/:id` URL). Join button navigates to the meeting room.

---

## Call Flow

```
User A opens /meeting/:id
  → subscribes MeetingChannel → connected() → perform("joined")
  → server records join, broadcasts presence:joined (nobody else yet)
  → UI shows "Waiting for other participant…"

User B opens /meeting/:id
  → subscribes → connected() → perform("joined")
  → server broadcasts presence:joined
  → User A receives it → participants=[B] → isInitiator=true → sends offer
  → User B receives offer → adds A to participants → sends answer
  → Both exchange ICE candidates
  → RTCPeerConnection reaches "connected" → video/audio flows P2P
```

---

## Planned Features

- [ ] In-meeting chat
- [ ] Invite users — browse/search users, send a meeting invite to a specific person
- [ ] Invite inbox / calendar view — day/week/month view of incoming invites
- [ ] Block users — prevent a specific user from sending invites or joining your meetings
- [ ] Host kick — host can remove a participant mid-call
