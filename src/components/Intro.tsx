import { useEffect, useMemo, useRef, useState } from "react";
import { useScramble, type ScrambleLine } from "../hooks/useScramble.ts";

const LINES = ["Ditó", "Orange teddy", "Lives on a cloud", "Talks back"] as const;
const STARTS = [0, 380, 760, 1140];
const HOLD_MS = 2900; // then fade
const FADE_MS = 600;
const SKIP_AT = 1000;

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const ICONS = [
  <Icon key="cloud"><path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9Z" /></Icon>,
  <Icon key="ring"><circle cx="12" cy="14" r="6" /><path d="m13.2 5.8 3.3-3.3" /></Icon>,
  <Icon key="moon"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" /></Icon>,
  <Icon key="note"><path d="M10 18V5l7 2v3" /><circle cx="7.5" cy="18" r="2.5" /></Icon>,
];

/** Full-screen scramble loader. The scene renders beneath it, so the bear is ready when it fades. A click or key only skips. */
export function Intro({ reduced, onDone }: { reduced: boolean; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const [skipVisible, setSkipVisible] = useState(false);
  const timers = useRef<number[]>([]);
  const fade = reduced ? 200 : FADE_MS;

  const lines = useMemo<ScrambleLine[]>(() => LINES.map((text, i) => ({ text, at: STARTS[i] })), []);
  const shown = useScramble(lines, !reduced);

  const leave = useRef(() => {});
  leave.current = () => {
    if (leaving) return;
    setLeaving(true);
    timers.current.forEach(window.clearTimeout);
    timers.current = [window.setTimeout(onDone, fade)];
  };

  useEffect(() => {
    timers.current = [
      window.setTimeout(() => setSkipVisible(true), reduced ? 0 : SKIP_AT),
      window.setTimeout(() => leave.current(), reduced ? 600 : HOLD_MS),
    ];
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation(); // the stage must not start from this key
      leave.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      timers.current.forEach(window.clearTimeout);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [reduced]);

  return (
    <div
      className={`intro ${leaving ? "is-leaving" : ""}`}
      style={{ transitionDuration: `${fade}ms` }}
      role="status"
      aria-live="off"
      onClick={(e) => {
        e.stopPropagation();
        leave.current();
      }}
    >
      <span className="visually-hidden">Ditó. Orange teddy. Lives on a cloud. Talks back.</span>
      <div className="intro__stack" aria-hidden="true">
        {LINES.map((text, i) => (
          <p key={text} className={`intro__line ${i === 0 ? "intro__line--lead" : ""} ${shown[i] === text ? "is-final" : ""}`} style={{ opacity: shown[i] === null ? 0 : 1 }}>
            {Array.from(shown[i] ?? text, (ch, k) => (
              <span key={k} className="intro__ch">{ch === " " ? " " : ch}</span>
            ))}
          </p>
        ))}
        <div className="intro__icons">
          {ICONS.map((icon, i) => (
            <span key={i} className="intro__icon" style={{ animationDelay: `${reduced ? 0 : 1200 + i * 120}ms` }}>{icon}</span>
          ))}
        </div>
      </div>
      <button type="button" className={`intro__skip ${skipVisible ? "is-in" : ""}`} tabIndex={skipVisible ? 0 : -1}>skip</button>
    </div>
  );
}
