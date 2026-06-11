import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth }         from "../contexts/AuthContext";
import { useMediaDevices } from "../hooks/useMediaDevices";
import { useWebRTC }       from "../hooks/useWebRTC";
import { useActionCable }  from "../hooks/useActionCable";
import { api }             from "../lib/api";
import VideoTile           from "../components/VideoTile";
import Controls            from "../components/Controls";
import ChatPanel           from "../components/ChatPanel";
import type { CableMessage, IceServer, Meeting } from "../types";
import type { ChatMessage } from "../components/ChatPanel";

export default function MeetingPage() {
  const { id: meetingId } = useParams<{ id: string }>();
  const { user }          = useAuth();
  const navigate          = useNavigate();
  const consumer          = useActionCable();

  const [participants, setParticipants] = useState<{ id: string; name: string }[]>([]);
  const [iceServers,   setIceServers]   = useState<IceServer[]>([]);
  const [meeting,      setMeeting]      = useState<Meeting | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [muteLocked,   setMuteLocked]   = useState(false);
  const [elapsed,      setElapsed]      = useState("00:00");

  const subRef          = useRef<ReturnType<typeof consumer.subscriptions.create> | null>(null);
  const joinedAtRef     = useRef<number | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const isHostRef       = useRef(false);

  useEffect(() => {
    api.get<{ ice_servers: IceServer[] }>("/ice_servers")
      .then((r) => setIceServers(r.ice_servers));
  }, []);

  useEffect(() => {
    if (meetingId) api.get<Meeting>(`/meetings/${meetingId}`).then((m) => {
      setMeeting(m);
      isHostRef.current = m.host.id === user?.id;
    });
  }, [meetingId]);

  const { stream: localStream, audioEnabled, videoEnabled, error: mediaError, toggleAudio, toggleVideo, disableAudio, stopAll } =
    useMediaDevices();

  useEffect(() => {
    const id = setInterval(() => {
      if (!joinedAtRef.current) return;
      const s  = Math.floor((Date.now() - joinedAtRef.current) / 1000);
      const mm = String(Math.floor(s / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      setElapsed(`${mm}:${ss}`);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const sendSignal = useCallback((msg: object) => {
    subRef.current?.perform("signal", msg);
  }, []);

  const { peers, connectPeer, disconnectPeer, handleSignal, replaceVideoTrack } = useWebRTC({
    localStream,
    iceServers,
    onSignal: sendSignal,
  });

  const connectPeerRef    = useRef(connectPeer);
  const disconnectPeerRef = useRef(disconnectPeer);
  const handleSignalRef   = useRef(handleSignal);
  useEffect(() => { connectPeerRef.current    = connectPeer; });
  useEffect(() => { disconnectPeerRef.current = disconnectPeer; });
  useEffect(() => { handleSignalRef.current   = handleSignal; });

  useEffect(() => {
    if (!meetingId || !user) return;

    const sub = consumer.subscriptions.create(
      { channel: "MeetingChannel", meeting_id: meetingId },
      {
        connected() {
          sub.perform("joined", {});
          joinedAtRef.current = Date.now();
        },

        rejected() {
          navigate("/dashboard?error=access_denied");
        },

        received(rawMsg: CableMessage) {
          if (rawMsg.type === "presence") {
            if (rawMsg.event === "existing_participants") {
              setParticipants(rawMsg.participants.map((p) => ({ id: p.user_id, name: p.user_name })));
              rawMsg.participants.forEach((p) => connectPeerRef.current(p.user_id, true));
              return;
            }
            if (rawMsg.event === "joined" && rawMsg.user_id !== user.id) {
              setParticipants((prev) => {
                if (prev.some((p) => p.id === rawMsg.user_id)) return prev;
                return [...prev, { id: rawMsg.user_id, name: rawMsg.user_name }];
              });
              connectPeerRef.current(rawMsg.user_id, false);
            }
            if (rawMsg.event === "left") {
              setParticipants((prev) => prev.filter((p) => p.id !== rawMsg.user_id));
              disconnectPeerRef.current(rawMsg.user_id);
            }
          }

          if (
            rawMsg.type === "offer" ||
            rawMsg.type === "answer" ||
            rawMsg.type === "ice_candidate"
          ) {
            if (rawMsg.from_user_id !== user.id && rawMsg.to_user_id === user.id) {
              handleSignalRef.current(rawMsg);
            }
          }

          if (rawMsg.type === "chat") {
            setChatMessages((prev) => [...prev, rawMsg]);
          }

          if (rawMsg.type === "kicked") {
            if (rawMsg.user_id === user.id) {
              stopAll();
              navigate("/dashboard?error=kicked");
            } else {
              setParticipants((prev) => prev.filter((p) => p.id !== rawMsg.user_id));
              disconnectPeerRef.current(rawMsg.user_id);
            }
          }

          if (rawMsg.type === "meeting_state") {
            if (rawMsg.mute_locked && !isHostRef.current) {
              disableAudio();
              setMuteLocked(true);
            }
          }

          if (rawMsg.type === "host_mute_all") {
            setMuteLocked(true);
            if (!isHostRef.current) disableAudio();
          }

          if (rawMsg.type === "host_unmute_all") {
            setMuteLocked(false);
          }

          if (rawMsg.type === "meeting_ended") {
            stopAll();
            navigate("/dashboard");
          }
        },
      }
    );

    subRef.current = sub;
    return () => {
      sub.unsubscribe();
      subRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId, user?.id]);

  async function startScreenShare() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track  = stream.getVideoTracks()[0];
      track.onended = () => stopScreenShare();
      replaceVideoTrack(track);
      screenStreamRef.current = stream;
      setScreenStream(stream);
      subRef.current?.perform("signal", { type: "screen_sharing", active: true });
    } catch {
      // user cancelled
    }
  }

  function stopScreenShare() {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenStream(null);
    replaceVideoTrack(null);
    subRef.current?.perform("signal", { type: "screen_sharing", active: false });
  }

  function leaveMeeting() {
    stopScreenShare();
    stopAll();
    subRef.current?.unsubscribe();
    navigate("/dashboard");
  }

  const isHost    = meeting?.host.id === user?.id;
  const peerList  = [...peers.entries()];
  const peerCount = peerList.length;

  function participantName(peerId: string) {
    return participants.find((p) => p.id === peerId)?.name ?? "Participant";
  }

  function gridColsClass(total: number) {
    if (total <= 1) return "grid-cols-1";
    if (total <= 4) return "grid-cols-2";
    return "grid-cols-3";
  }

  if (mediaError) {
    const cameraInUse = mediaError.toLowerCase().includes("could not start");
    return (
      <div className="flex items-center justify-center h-screen bg-slate-900">
        <div className="text-center max-w-sm px-4">
          <p className="text-red-400 mb-2 font-medium">
            {cameraInUse ? "Camera in use or unavailable" : "Camera/microphone access denied"}
          </p>
          <p className="text-slate-400 text-sm mb-4">{mediaError}</p>
          {cameraInUse && (
            <p className="text-slate-500 text-xs">
              Close other apps using your camera (Zoom, Teams, another tab) and refresh.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-900 flex flex-col overflow-hidden">
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 relative flex items-center justify-center p-4 overflow-hidden">

          {peerCount === 0 && (
            <>
              <div className="w-full max-w-3xl">
                <VideoTile stream={null} label="Waiting for other participant…" muted={false} />
              </div>
              <div className="absolute bottom-6 right-6 w-48 rounded-xl overflow-hidden shadow-2xl border border-slate-700">
                <VideoTile stream={screenStream ?? localStream} label={user?.name ?? "You"} muted={true} />
              </div>
            </>
          )}

          {peerCount === 1 && (
            <>
              <div className="w-full max-w-3xl relative group">
                <VideoTile
                  stream={peerList[0][1].stream}
                  label={participantName(peerList[0][0])}
                  muted={false}
                />
                {isHost && (
                  <button
                    onClick={() => subRef.current?.perform("kick", { user_id: peerList[0][0] })}
                    className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded-lg"
                  >
                    Kick
                  </button>
                )}
                {peerList[0][1].connectionState !== "connected" && peerList[0][1].stream && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-yellow-600 text-xs px-3 py-1 rounded-full">
                    {peerList[0][1].connectionState}
                  </div>
                )}
              </div>
              <div className="absolute bottom-6 right-6 w-48 rounded-xl overflow-hidden shadow-2xl border border-slate-700">
                <VideoTile stream={screenStream ?? localStream} label={user?.name ?? "You"} muted={true} />
              </div>
            </>
          )}

          {peerCount >= 2 && (
            <div className={`grid ${gridColsClass(peerCount + 1)} gap-3 w-full`}>
              {peerList.map(([peerId, peerState]) => (
                <div key={peerId} className="relative group">
                  <VideoTile
                    stream={peerState.stream}
                    label={participantName(peerId)}
                    muted={false}
                  />
                  {isHost && (
                    <button
                      onClick={() => subRef.current?.perform("kick", { user_id: peerId })}
                      className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded-lg"
                    >
                      Kick
                    </button>
                  )}
                  {peerState.connectionState !== "connected" && peerState.stream && (
                    <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-yellow-600 text-xs px-3 py-1 rounded-full">
                      {peerState.connectionState}
                    </div>
                  )}
                </div>
              ))}
              <div>
                <VideoTile stream={screenStream ?? localStream} label={user?.name ?? "You"} muted={true} />
              </div>
            </div>
          )}

        </div>

        <ChatPanel
          messages={chatMessages}
          currentUserId={user?.id ?? ""}
          onSend={(message) => subRef.current?.perform("chat", { message })}
        />
      </div>

      <Controls
        audioEnabled={audioEnabled}
        videoEnabled={videoEnabled}
        isScreenSharing={!!screenStream}
        isHost={isHost ?? false}
        muteLocked={muteLocked}
        elapsed={elapsed}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onToggleScreen={screenStream ? stopScreenShare : startScreenShare}
        onMuteAll={() => subRef.current?.perform("mute_all", {})}
        onUnmuteAll={() => subRef.current?.perform("unmute_all", {})}
        onLeave={leaveMeeting}
      />
    </div>
  );
}
