interface ControlsProps {
  audioEnabled:    boolean;
  videoEnabled:    boolean;
  isScreenSharing: boolean;
  isHost:          boolean;
  muteLocked:      boolean;
  elapsed:         string;
  onToggleAudio:   () => void;
  onToggleVideo:   () => void;
  onToggleScreen:  () => void;
  onMuteAll:       () => void;
  onUnmuteAll:     () => void;
  onLeave:         () => void;
}

export default function Controls({
  audioEnabled, videoEnabled, isScreenSharing, isHost, muteLocked, elapsed,
  onToggleAudio, onToggleVideo, onToggleScreen, onMuteAll, onUnmuteAll, onLeave,
}: ControlsProps) {
  const audioDisabled = !isHost && muteLocked;

  return (
    <div className="h-16 bg-slate-800 border-t border-slate-700 flex items-center justify-between px-6">
      <div className="text-sm text-slate-400 font-mono w-20">{elapsed}</div>

      <div className="flex items-center gap-3">
        <button
          onClick={audioDisabled ? undefined : onToggleAudio}
          title={audioDisabled ? "Muted by host" : audioEnabled ? "Mute mic" : "Unmute mic"}
          disabled={audioDisabled}
          className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
            audioDisabled
              ? "bg-red-900 opacity-50 cursor-not-allowed"
              : audioEnabled
                ? "bg-slate-700 hover:bg-slate-600"
                : "bg-red-600 hover:bg-red-700"
          }`}
        >
          {audioEnabled && !audioDisabled ? "🎤" : "🔇"}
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
          onClick={onToggleScreen}
          title={isScreenSharing ? "Stop sharing screen" : "Share screen"}
          className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition ${
            isScreenSharing ? "bg-blue-600 hover:bg-blue-700" : "bg-slate-700 hover:bg-slate-600"
          }`}
        >
          🖥️
        </button>

        <button
          onClick={onLeave}
          title="Leave meeting"
          className="w-10 h-10 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center text-lg transition"
        >
          📵
        </button>
      </div>

      <div className="w-24 flex justify-end">
        {isHost && (
          muteLocked ? (
            <button
              onClick={onUnmuteAll}
              className="text-xs bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 rounded-lg text-white"
            >
              Unlock mics
            </button>
          ) : (
            <button
              onClick={onMuteAll}
              className="text-xs bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg text-slate-300"
            >
              Mute all
            </button>
          )
        )}
      </div>
    </div>
  );
}
