import { useEffect, useRef } from "react";

const CHAR_MS = 32;
const END_PAUSE = 110; // after . ? !
const COMMA_PAUSE = 60;
const CURSOR_LINGER = 1200; // the block cursor keeps blinking this long after the line ends

export interface TypewriterOptions {
  /** Full target text. May grow while `final` is false (a streamed reply). */
  text: string;
  /** No more text will arrive: finish when everything is shown. */
  final: boolean;
  /** Show it all at once (reduced motion, going back). */
  instant: boolean;
  /** Bumps to finish the current line right now. */
  skip: number;
  onTyping: (typing: boolean) => void;
  onDone: () => void;
}

/**
 * Types `text` into two spans (typed / still-hidden rest) by writing textContent directly: React state is only touched
 * when a line starts and ends. The hidden rest keeps the final layout, so nothing reflows while typing.
 */
export function useTypewriter({ text, final, instant, skip, onTyping, onDone }: TypewriterOptions) {
  const typed = useRef<HTMLSpanElement>(null);
  const rest = useRef<HTMLSpanElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const s = useRef({ i: 0, timer: 0, fade: 0, done: false, typing: false, skip });
  const live = useRef({ text, final, onTyping, onDone });

  useEffect(() => {
    live.current = { text, final, onTyping, onDone };
  });

  useEffect(() => {
    const st = s.current;
    const paint = () => {
      const t = live.current.text;
      st.i = Math.min(st.i, t.length);
      if (typed.current) typed.current.textContent = t.slice(0, st.i);
      if (rest.current) rest.current.textContent = t.slice(st.i);
    };
    const setTyping = (on: boolean) => {
      if (st.typing === on) return;
      st.typing = on;
      live.current.onTyping(on);
    };
    const finish = () => {
      if (st.done) return;
      st.done = true;
      st.i = live.current.text.length;
      paint();
      setTyping(false);
      window.clearTimeout(st.fade);
      st.fade = window.setTimeout(() => cursor.current?.classList.add("is-off"), instant ? 0 : CURSOR_LINGER);
      live.current.onDone();
    };
    const tick = () => {
      st.timer = 0;
      const t = live.current.text;
      if (st.i >= t.length) {
        if (live.current.final) finish();
        else setTyping(false); // waiting for more of the stream
        return;
      }
      setTyping(true);
      st.i++;
      paint();
      const ch = t[st.i - 1];
      const extra = st.i >= t.length ? 0 : /[.?!]/.test(ch) ? END_PAUSE : ch === "," ? COMMA_PAUSE : 0;
      st.timer = window.setTimeout(tick, CHAR_MS + extra);
    };

    if (st.skip !== skip) {
      st.skip = skip;
      window.clearTimeout(st.timer);
      st.timer = 0;
      st.i = live.current.text.length;
      paint();
      if (live.current.final) finish();
      return;
    }
    if (instant) {
      window.clearTimeout(st.timer);
      st.timer = 0;
      st.i = text.length;
      paint();
      if (final) finish();
      return;
    }
    if (st.done) {
      paint();
      return;
    }
    if (!st.timer) tick();
  }, [text, final, instant, skip]);

  useEffect(() => {
    const st = s.current;
    return () => {
      window.clearTimeout(st.timer);
      st.timer = 0;
      if (st.typing) live.current.onTyping(false);
      st.typing = false;
    };
  }, []);

  return { typed, rest, cursor };
}
