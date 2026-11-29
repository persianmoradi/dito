import { lazy, Suspense, useEffect, useState } from "react";
import { useTrick } from "../tricks.ts";

const Scene = lazy(() => import("./Scene.tsx"));

interface StageProps {
  started: boolean;
  reduced: boolean;
  /** Dimmed backdrop (sleep). */
  dim: boolean;
  /** The experience may start (the intro is gone). */
  ready: boolean;
  onStart: () => void;
}

/** True while the tab is visible. */
function useVisible() {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return visible;
}

/** Three drifting z's by his head while Ditó sleeps; anchored on the --head-x/--head-y the 3D scene writes. */
function Zzz() {
  if (useTrick() !== "sleep") return null;
  return (
    <div className="zzz" aria-hidden="true">
      <span>z</span><span>z</span><span>z</span>
    </div>
  );
}

/** Warm gradient backdrop + the transparent bear canvas. Pre-start the whole stage is the start button. */
export function Stage({ started, reduced, dim, ready, onStart }: StageProps) {
  const visible = useVisible();
  const idle = !started && ready;
  return (
    <div
      className={`stage ${started ? "is-started" : ""}`}
      role={idle ? "button" : undefined}
      tabIndex={idle ? 0 : undefined}
      aria-label={idle ? "Start with Ditó" : undefined}
      onClick={idle ? onStart : undefined}
      onKeyDown={idle ? (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onStart();
        }
      } : undefined}
    >
      <Suspense fallback={null}>
        <Scene started={started} reduced={reduced} visible={visible} />
      </Suspense>
      <div className={`stage__dim ${dim ? "is-on" : ""}`} aria-hidden="true" />
      <Zzz />
    </div>
  );
}
