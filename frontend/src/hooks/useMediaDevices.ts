import { useCallback, useEffect, useRef, useState } from "react";

interface MediaState {
  stream:        MediaStream | null;
  audioEnabled:  boolean;
  videoEnabled:  boolean;
  error:         string | null;
  toggleAudio:   () => void;
  toggleVideo:   () => void;
  disableAudio:  () => void;
  stopAll:       () => void;
}

export function useMediaDevices(): MediaState {
  const streamRef = useRef<MediaStream | null>(null);
  const [stream,       setStream]       = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [error,        setError]        = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const tryGetMedia = (video: MediaTrackConstraints | boolean) =>
      navigator.mediaDevices.getUserMedia({ audio: true, video });

    // Try HD first, fall back to any resolution (some Linux/Chrome combos reject
    // specific constraints even when the camera is available).
    tryGetMedia({ width: { ideal: 1280 }, height: { ideal: 720 } })
      .catch(() => tryGetMedia(true))
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s;
        setStream(s);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const toggleAudio = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setAudioEnabled(track.enabled);
  }, []);

  const disableAudio = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = false;
    setAudioEnabled(false);
  }, []);

  const toggleVideo = useCallback(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setVideoEnabled(track.enabled);
  }, []);

  const stopAll = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  return { stream, audioEnabled, videoEnabled, error, toggleAudio, toggleVideo, disableAudio, stopAll };
}
