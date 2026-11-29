import { useEffect, useState } from "react";

const GLYPHS = "abcdefghijklmnopqrstuvwxyz·+*";
const FRAME_MS = 40; // glyphs reshuffle at this rate
const LOCK_BASE = 300; // cycling before the first character locks
const LOCK_STEP = 45; // then one character locks every 45 ms, left to right

export interface ScrambleLine {
  text: string;
  /** ms after the intro starts */
  at: number;
}

const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** Pure: the string for `line` `elapsed` ms into the intro (spaces stay spaces; locked chars are final). */
export function scrambleAt(line: ScrambleLine, elapsed: number) {
  const age = elapsed - line.at;
  if (age < 0) return null;
  return Array.from(line.text, (ch, i) => (ch === " " || age >= LOCK_BASE + LOCK_STEP * i ? ch : glyph())).join("");
}

/** Decodes every line on one 40 ms timer. `null` = not started yet. With `enabled=false` everything is final at once. */
export function useScramble(lines: readonly ScrambleLine[], enabled: boolean) {
  const [out, setOut] = useState<(string | null)[]>(() => lines.map((l) => (enabled ? null : l.text)));
  useEffect(() => {
    if (!enabled) {
      setOut(lines.map((l) => l.text));
      return;
    }
    const t0 = performance.now();
    const last = Math.max(...lines.map((l) => l.at + LOCK_BASE + LOCK_STEP * l.text.length));
    const step = () => {
      const el = performance.now() - t0;
      setOut(lines.map((l) => (el >= last ? l.text : scrambleAt(l, el))));
      if (el >= last) clearInterval(id);
    };
    const id = window.setInterval(step, FRAME_MS);
    step();
    return () => clearInterval(id);
  }, [lines, enabled]);
  return out;
}
