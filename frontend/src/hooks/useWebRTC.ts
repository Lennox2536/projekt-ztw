import { useCallback, useEffect, useRef, useState } from "react";
import type { CableMessage, IceServer } from "../types";

export interface PeerState {
  stream:          MediaStream | null;
  connectionState: RTCPeerConnectionState;
}

interface UseWebRTCOptions {
  localStream: MediaStream | null;
  iceServers:  IceServer[];
  onSignal:    (msg: object) => void;
}

const FALLBACK_ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

export function useWebRTC({ localStream, iceServers, onSignal }: UseWebRTCOptions) {
  const pcMap           = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingSignals  = useRef<Map<string, CableMessage[]>>(new Map());
  const pendingConnects = useRef<{ peerId: string; initiator: boolean }[]>([]);
  const onSignalRef     = useRef(onSignal);
  const localStreamRef  = useRef(localStream);
  const iceServersRef   = useRef(iceServers);

  const [peers, setPeers] = useState<Map<string, PeerState>>(new Map());

  useEffect(() => { onSignalRef.current = onSignal; });
  useEffect(() => { iceServersRef.current = iceServers; });

  const updatePeer = useCallback((peerId: string, patch: Partial<PeerState>) => {
    setPeers((prev) => {
      const next = new Map(prev);
      const cur  = next.get(peerId) ?? { stream: null, connectionState: "new" as RTCPeerConnectionState };
      next.set(peerId, { ...cur, ...patch });
      return next;
    });
  }, []);

  const createPC = useCallback((peerId: string, initiator: boolean) => {
    if (pcMap.current.has(peerId)) return;

    const ice = iceServersRef.current.length > 0 ? iceServersRef.current : FALLBACK_ICE;
    const pc  = new RTCPeerConnection({ iceServers: ice });
    pcMap.current.set(peerId, pc);

    const ls = localStreamRef.current;
    if (ls) ls.getTracks().forEach((t) => pc.addTrack(t, ls));

    const remoteMs = new MediaStream();
    pc.ontrack = (evt) => {
      evt.streams[0]?.getTracks().forEach((t) => {
        if (!remoteMs.getTrackById(t.id)) remoteMs.addTrack(t);
      });
      updatePeer(peerId, { stream: new MediaStream(remoteMs.getTracks()) });
    };

    pc.onicecandidate = (evt) => {
      if (evt.candidate)
        onSignalRef.current({ type: "ice_candidate", payload: evt.candidate.toJSON(), to_user_id: peerId });
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      updatePeer(peerId, { connectionState: state });
      if (state === "disconnected" || state === "failed" || state === "closed")
        updatePeer(peerId, { stream: null });
    };

    (pendingSignals.current.get(peerId) ?? []).forEach((sig) =>
      processSignal(pc, peerId, sig, onSignalRef)
    );
    pendingSignals.current.delete(peerId);

    if (initiator) {
      pc.createOffer()
        .then((o) => pc.setLocalDescription(o))
        .then(() => {
          if (pc.localDescription)
            onSignalRef.current({ type: "offer", payload: pc.localDescription, to_user_id: peerId });
        })
        .catch((e) => console.error("[WebRTC] createOffer:", e));
    }

    updatePeer(peerId, { stream: null, connectionState: "new" });
  }, [updatePeer]);

  const connectPeer = useCallback((peerId: string, initiator: boolean) => {
    if (!localStreamRef.current) {
      pendingConnects.current.push({ peerId, initiator });
      return;
    }
    createPC(peerId, initiator);
  }, [createPC]);

  useEffect(() => {
    localStreamRef.current = localStream;
    if (!localStream) return;
    const pending = pendingConnects.current.splice(0);
    pending.forEach(({ peerId, initiator }) => createPC(peerId, initiator));
  }, [localStream, createPC]);

  const disconnectPeer = useCallback((peerId: string) => {
    pcMap.current.get(peerId)?.close();
    pcMap.current.delete(peerId);
    pendingSignals.current.delete(peerId);
    setPeers((prev) => { const n = new Map(prev); n.delete(peerId); return n; });
  }, []);

  const handleSignal = useCallback((msg: CableMessage) => {
    if (msg.type !== "offer" && msg.type !== "answer" && msg.type !== "ice_candidate") return;
    const peerId = msg.from_user_id;
    const pc = pcMap.current.get(peerId);
    if (!pc) {
      const buf = pendingSignals.current.get(peerId) ?? [];
      buf.push(msg);
      pendingSignals.current.set(peerId, buf);
      return;
    }
    processSignal(pc, peerId, msg, onSignalRef);
  }, []);

  const replaceVideoTrack = useCallback((track: MediaStreamTrack | null) => {
    pcMap.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (!sender) return;
      sender.replaceTrack(track ?? localStreamRef.current?.getVideoTracks()[0] ?? null);
    });
  }, []);

  useEffect(() => () => {
    pcMap.current.forEach((pc) => pc.close());
    pcMap.current.clear();
  }, []);

  return { peers, connectPeer, disconnectPeer, handleSignal, replaceVideoTrack };
}

function processSignal(
  pc: RTCPeerConnection,
  peerId: string,
  msg: CableMessage,
  ref: { current: (msg: object) => void }
) {
  if (msg.type === "offer") {
    pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
      .then(() => pc.createAnswer())
      .then((a) => pc.setLocalDescription(a))
      .then(() => {
        if (pc.localDescription)
          ref.current({ type: "answer", payload: pc.localDescription, to_user_id: peerId });
      })
      .catch((e) => console.error("[WebRTC] answer chain:", e));
    return;
  }
  if (msg.type === "answer") {
    pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
      .catch((e) => console.error("[WebRTC] setRemoteDescription(answer):", e));
    return;
  }
  if (msg.type === "ice_candidate") {
    pc.addIceCandidate(new RTCIceCandidate(msg.payload))
      .catch((e) => console.error("[WebRTC] addIceCandidate:", e));
  }
}
