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
  const [isInitiator,  setIsInitiator]  = useState(false);
  const [iceServers,   setIceServers]   = useState<IceServer[]>([]);
  const [meeting,      setMeeting]      = useState<Meeting | null>(null);
  const [sessionKey,   setSessionKey]   = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const subRef = useRef<ReturnType<typeof consumer.subscriptions.create> | null>(null);

  useEffect(() => {
    api.get<{ ice_servers: IceServer[] }>("/ice_servers")
      .then((r) => setIceServers(r.ice_servers));
  }, []);

  useEffect(() => {
    if (meetingId) api.get<Meeting>(`/meetings/${meetingId}`).then(setMeeting);
  }, [meetingId]);

  const { stream: localStream, audioEnabled, videoEnabled, error: mediaError, toggleAudio, toggleVideo, stopAll } =
    useMediaDevices();

  const sendSignal = useCallback((msg: object) => {
    subRef.current?.perform("signal", msg);
  }, []);

  const { remoteStream, connectionState, handleSignal } = useWebRTC({
    localStream,
    iceServers,
    isInitiator,
    sessionKey,
    onSignal: sendSignal,
  });

  const handleSignalRef = useRef(handleSignal);
  useEffect(() => { handleSignalRef.current = handleSignal; });

  useEffect(() => {
    if (!meetingId || !user) return;

    const sub = consumer.subscriptions.create(
      { channel: "MeetingChannel", meeting_id: meetingId },
      {
        connected() {
          sub.perform("joined", {});
        },

        rejected() {
          navigate("/dashboard?error=access_denied");
        },

        received(rawMsg: CableMessage) {
          if (rawMsg.type === "presence") {
            if (rawMsg.event === "existing_participants") {
              setParticipants(rawMsg.participants.map((p) => ({ id: p.user_id, name: p.user_name })));
              return;
            }
            if (rawMsg.event === "joined" && rawMsg.user_id !== user.id) {
              setParticipants((prev) => {
                if (prev.some((p) => p.id === rawMsg.user_id)) return prev;
                if (prev.length === 0) setIsInitiator(true);
                return [...prev, { id: rawMsg.user_id, name: rawMsg.user_name }];
              });
            }
            if (rawMsg.event === "left") {
              setParticipants((prev) => prev.filter((p) => p.id !== rawMsg.user_id));
              setIsInitiator(false);
              setSessionKey((k) => k + 1);
            }
          }

          if (
            rawMsg.type === "offer" ||
            rawMsg.type === "answer" ||
            rawMsg.type === "ice_candidate"
          ) {
            if (rawMsg.from_user_id !== user.id) {
              setParticipants((prev) =>
                prev.some((p) => p.id === rawMsg.from_user_id)
                  ? prev
                  : [...prev, { id: rawMsg.from_user_id, name: "Unknown" }]
              );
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
              setIsInitiator(false);
              setSessionKey((k) => k + 1);
            }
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

  function leaveMeeting() {
    stopAll();
    subRef.current?.unsubscribe();
    navigate("/dashboard");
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
      <div className="flex-1 relative flex items-center justify-center p-4">
        <div className="w-full max-w-3xl relative group">
          <VideoTile
            stream={participants.length > 0 ? remoteStream : null}
            label={participants.length > 0 ? participants[0].name : "Waiting for other participant…"}
            muted={false}
          />
          {meeting?.host.id === user?.id && participants.length > 0 && (
            <button
              onClick={() => subRef.current?.perform("kick", { user_id: participants[0].id })}
              className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded-lg"
            >
              Kick
            </button>
          )}
        </div>

        <div className="absolute bottom-6 right-6 w-48 rounded-xl overflow-hidden shadow-2xl border border-slate-700">
          <VideoTile stream={localStream} label={user?.name ?? "You"} muted={true} />
        </div>

        {connectionState !== "connected" && remoteStream && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-yellow-600 text-xs px-3 py-1 rounded-full">
            {connectionState}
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
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onLeave={leaveMeeting}
      />
    </div>
  );
}
