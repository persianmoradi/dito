import { useMusic } from "../audio.ts";

/** Vertical sound pill: one toggle for music and Ditó's voice. The EQ moves while audio plays. */
export function SoundPill({ music }: { music: ReturnType<typeof useMusic> }) {
  const muted = !music.on;
  return (
    <button
      type="button"
      // "music-btn" keeps the audio unlock hook from double-handling this tap
      className={`sound-pill music-btn ${music.playing ? "is-playing" : ""} ${music.asleep ? "is-asleep" : ""} ${muted ? "is-muted" : ""}`}
      aria-pressed={music.on}
      aria-label="Sound on/off"
      title={music.on ? "Sound off" : "Sound on"}
      onClick={music.toggle}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
        <path className="sound-pill__wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
        <path className="sound-pill__slash" d="M4 4l16 16" pathLength={1} />
      </svg>
      <span className="sound-pill__eq" aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}
