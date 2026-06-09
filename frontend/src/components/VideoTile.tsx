import { useEffect, useRef } from "react";

interface VideoTileProps {
  stream: MediaStream | null;
  label:  string;
  muted:  boolean;
}

export default function VideoTile({ stream, label, muted }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) el.play().catch(() => { /* autoplay may be blocked */ });
  }, [stream]);

  return (
    <div className="relative w-full bg-slate-800 rounded-xl overflow-hidden aspect-video">
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="flex items-center justify-center h-full text-slate-500 text-sm">
          {label}
        </div>
      )}
      <span className="absolute bottom-2 left-3 text-xs text-white bg-black/50 px-2 py-0.5 rounded">
        {label}
      </span>
    </div>
  );
}
