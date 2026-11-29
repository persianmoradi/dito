import { useEffect, useRef, useState } from "react";

const HOLD_MS = 700;

interface BackButtonProps {
  /** At least one step to go back. */
  visible: boolean;
  onBack: () => void;
  onRestart: () => void;
}

/** Round back button: tap = one step back, press and hold 700 ms (a ring fills) = restart the conversation. */
export function BackButton({ visible, onBack, onRestart }: BackButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(0);
  const fired = useRef(false);

  const start = () => {
    fired.current = false;
    setHolding(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      fired.current = true;
      setHolding(false);
      onRestart();
    }, HOLD_MS);
  };
  const end = (commit: boolean) => {
    window.clearTimeout(timer.current);
    setHolding(false);
    if (commit && !fired.current) onBack();
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      className={`back-btn ${visible ? "is-visible" : ""} ${holding ? "is-holding" : ""}`}
      aria-label="Back, hold to restart"
      tabIndex={visible ? 0 : -1}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        start();
      }}
      onPointerUp={() => end(true)}
      onPointerLeave={() => end(false)}
      onPointerCancel={() => end(false)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        end(true);
      }}
      onBlur={() => end(false)}
      onClick={(e) => {
        if (e.detail === 0) onBack(); // pointer and keys are handled above; assistive tech arrives as a bare click
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
      </svg>
    </button>
  );
}
