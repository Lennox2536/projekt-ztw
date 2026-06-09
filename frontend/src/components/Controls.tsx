interface ControlsProps {
  audioEnabled: boolean;
  videoEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onLeave:       () => void;
}

export default function Controls({ audioEnabled, videoEnabled, onToggleAudio, onToggleVideo, onLeave }: ControlsProps) {
  return (
    <div className="h-16 bg-slate-800 border-t border-slate-700 flex items-center justify-center gap-4 px-6">
      <button
        onClick={onToggleAudio}
        title={audioEnabled ? "Mute mic" : "Unmute mic"}
        className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
          audioEnabled ? "bg-slate-700 hover:bg-slate-600" : "bg-red-600 hover:bg-red-700"
        }`}
      >
        {audioEnabled ? "🎤" : "🔇"}
      </button>

      <button
        onClick={onToggleVideo}
        title={videoEnabled ? "Turn off camera" : "Turn on camera"}
        className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
          videoEnabled ? "bg-slate-700 hover:bg-slate-600" : "bg-red-600 hover:bg-red-700"
        }`}
      >
        {videoEnabled ? "📷" : "🚫"}
      </button>

      <button
        onClick={onLeave}
        title="Leave meeting"
        className="w-10 h-10 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-lg transition"
      >
        📵
      </button>
    </div>
  );
}
