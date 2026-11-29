import { useRef, useState } from "react";
import type { Chip } from "../content/dialogue.ts";

const isTime = (label: string) => /^\d\d:\d\d$/.test(label) || label === "Right now";

interface ChipsProps {
  chips: Chip[];
  /** Visible and animating in (the line, and any trick, is over). */
  ready: boolean;
  /** A chip was picked: fade out. */
  leaving: boolean;
  onPick: (chip: Chip) => void;
}

/** Pill buttons of the branching dialogue. Always laid out (hidden until ready) so the column never shifts. Arrow keys rove. */
export function Chips({ chips, ready, leaving, onPick }: ChipsProps) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const times = chips.some((c) => isTime(c.label));

  const move = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (i + step + chips.length) % chips.length;
    setActive(n);
    refs.current[n]?.focus();
  };

  return (
    <div className={`chips ${times ? "chips--times" : ""} ${ready ? "is-in" : ""} ${leaving ? "is-leaving" : ""}`} role="group" aria-label="Choices">
      {chips.map((c, i) => (
        <button
          key={c.label}
          ref={(el) => void (refs.current[i] = el)}
          type="button"
          className={`chip ${isTime(c.label) ? "chip--time" : ""}`}
          style={{ "--i": i } as React.CSSProperties}
          tabIndex={i === active ? 0 : -1}
          onClick={() => onPick(c)}
          onFocus={() => setActive(i)}
          onKeyDown={(e) => move(e, i)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
