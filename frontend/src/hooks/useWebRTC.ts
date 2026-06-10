import { useCallback, useEffect, useRef, useState } from "react";
import type { CableMessage, IceServer } from "../types";

interface UseWebRTCOptions {
  localStream: MediaStream | null;
  iceServers:  IceServer[];
  isInitiator: boolean;
  sessionKey:  number;
  onSignal:    (msg: object) => void;
}

const FALLBACK_ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

export function useWebRTC({ localStream, iceServers, isInitiator, sessionKey, onSignal }: UseWebRTCOptions) {
  const pcRef          = useRef<RTCPeerConnection | null>(null);
  const pendingSignals = useRef<CableMessage[]>([]);
  const onSignalRef    = useRef(onSignal);
  const localStreamRef = useRef(localStream);

  const [remoteStream,    setRemoteStream]    = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>("new");

  useEffect(() => { onSignalRef.current = onSignal; });
  useEffect(() => { localStreamRef.current = localStream; });

  useEffect(() => {
    if (!localStream) return;

    const ice = iceServers.length > 0 ? iceServers : FALLBACK_ICE;
    const pc  = new RTCPeerConnection({ iceServers: ice });
    pcRef.current = pc;

    localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));

    const remoteMs = new MediaStream();
    pc.ontrack = (evt) => {
      evt.streams[0]?.getTracks().forEach((t) => {
        if (!remoteMs.getTrackById(t.id)) remoteMs.addTrack(t);
      });
      setRemoteStream(new MediaStream(remoteMs.getTracks()));
    };

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        onSignalRef.current({ type: "ice_candidate", payload: evt.candidate.toJSON() });
      }
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      setConnectionState(state);
      if (state === "disconnected" || state === "failed" || state === "closed") {
        setRemoteStream(null);
      }
    };

    pendingSignals.current.splice(0).forEach((sig) => processSignal(pc, sig, onSignalRef));

    return () => {
      pc.close();
      pcRef.current = null;
      setRemoteStream(null);
      setConnectionState("new");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localStream, sessionKey]);

  useEffect(() => {
    if (!pcRef.current || !iceServers.length) return;
    try { pcRef.current.setConfiguration({ iceServers }); } catch { /* not all browsers support this */ }
  }, [iceServers]);

  useEffect(() => {
    if (!isInitiator || !pcRef.current) return;
    if (pcRef.current.signalingState !== "stable") return;
    sendOffer(pcRef.current, onSignalRef);
  }, [isInitiator, sessionKey]);

  const handleSignal = useCallback((msg: CableMessage) => {
    const pc = pcRef.current;
    if (!pc) { pendingSignals.current.push(msg); return; }
    processSignal(pc, msg, onSignalRef);
  }, []);

  const replaceVideoTrack = useCallback((track: MediaStreamTrack | null) => {
    const pc = pcRef.current;
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === "video");
    if (!sender) return;
    const revert = track ?? localStreamRef.current?.getVideoTracks()[0] ?? null;
    sender.replaceTrack(revert);
  }, []);

  return { remoteStream, connectionState, handleSignal, replaceVideoTrack };
}

function sendOffer(
  pc: RTCPeerConnection,
  ref: React.MutableRefObject<(msg: object) => void>
) {
  pc.createOffer()
    .then((offer) => pc.setLocalDescription(offer))
    .then(() => {
      if (pc.localDescription) ref.current({ type: "offer", payload: pc.localDescription });
    })
    .catch((e) => console.error("[WebRTC] createOffer failed:", e));
}

function processSignal(
  pc: RTCPeerConnection,
  msg: CableMessage,
  ref: React.MutableRefObject<(msg: object) => void>
) {
  if (msg.type === "offer") {
    pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
      .then(() => pc.createAnswer())
      .then((answer) => pc.setLocalDescription(answer))
      .then(() => {
        if (pc.localDescription) ref.current({ type: "answer", payload: pc.localDescription });
      })
      .catch((e) => console.error("[WebRTC] answer chain failed:", e));
    return;
  }

  if (msg.type === "answer") {
    pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
      .catch((e) => console.error("[WebRTC] setRemoteDescription(answer) failed:", e));
    return;
  }

  if (msg.type === "ice_candidate") {
    pc.addIceCandidate(new RTCIceCandidate(msg.payload))
      .catch((e) => console.error("[WebRTC] addIceCandidate failed:", e));
  }
}
