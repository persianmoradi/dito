import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { AI_CHIPS, AI_ERROR_CHIPS, AI_ERROR_LINE, getNode, ROOT_LINES, type Chip, type DialogueNode } from "../content/dialogue.ts";
import { onlyBearEmoji } from "../lib.ts";
import { moods, talk, tricks } from "../tricks.ts";
import type { DitoChat } from "../useDitoChat.ts";

const START_LEAD = 700; // the bear slides first, the dialogue begins after
const CHIPS_LEAVE = 220; // chips fade (150 ms), then the next line begins
const CHIPS_DELAY = 150; // after the last line completes
const GONE_MS = 400;
const TRICK_WAIT_MAX = 3500;

/** Pause between two lines of one reply: 500 ms + 25 ms per char, capped. */
export const lineGap = (chars: number) => Math.min(1400, 500 + 25 * chars);

interface Hist {
  id: number;
  text: string;
}

export interface ConvState {
  node: string | null;
  /** Remounts the chips. */
  visit: number;
  /** Remounts the current line. */
  lineId: number;
  lines: string[];
  idx: number;
  now: string;
  instant: boolean;
  lineDone: boolean;
  chipsReady: boolean;
  leaving: boolean;
  hist: Hist | null;
  gone: Hist | null;
  stack: string[];
  askOpen: boolean;
  tint: boolean;
  chips: Chip[];
  ai: boolean;
  waitTrick: boolean;
  /** Per node: the line that preceded its last line when it was first shown (what Back puts in the ghost line). */
  before: Record<string, string>;
}

const INITIAL: ConvState = {
  node: null, visit: 0, lineId: 0, lines: [], idx: 0, now: "", instant: false, lineDone: false, chipsReady: false, leaving: false,
  hist: null, gone: null, stack: [], askOpen: false, tint: false, chips: [], ai: false, waitTrick: false, before: {},
};

type Action =
  | { t: "reset" }
  | { t: "enter"; node: DialogueNode; lines: string[]; instant: boolean; stack: string[]; waitTrick: boolean; pop: boolean }
  | { t: "enterAi" }
  | { t: "next" }
  | { t: "lineDone"; lineId: number; text?: string }
  | { t: "chipsReady"; visit: number }
  | { t: "leaving" }
  | { t: "goneClear"; id: number }
  | { t: "askOpen" };

/** The line that was on screen becomes the single history line; the older one fades out. */
const pushHist = (s: ConvState): Pick<ConvState, "hist" | "gone"> =>
  s.now ? { hist: { id: s.lineId, text: s.now }, gone: s.hist } : { hist: s.hist, gone: s.gone };

function reduce(s: ConvState, a: Action): ConvState {
  switch (a.t) {
    case "reset":
      return INITIAL;
    case "enter": {
      const fresh = a.lines.length > 0;
      const prev = a.lines.length > 1 ? a.lines[a.lines.length - 2] : s.now;
      // going back: the ghost line is what preceded this node's line the first time round, not the line we are leaving
      const hist: Pick<ConvState, "hist" | "gone"> = !fresh
        ? { hist: s.hist, gone: s.gone }
        : a.pop
          ? { hist: s.before[a.node.id] ? { id: s.lineId + 1000000, text: s.before[a.node.id] } : null, gone: s.hist }
          : pushHist(s);
      return {
        ...s,
        ...hist,
        before: fresh && !a.pop && prev ? { ...s.before, [a.node.id]: prev } : s.before,
        node: a.node.id, visit: s.visit + 1, lineId: fresh ? s.lineId + 1 : s.lineId, lines: a.lines, idx: 0,
        now: fresh ? a.lines[0] : s.now, instant: a.instant, lineDone: !fresh, chipsReady: false, leaving: false,
        stack: a.stack, tint: a.node.mood === "sleep", chips: a.node.chips, ai: false, waitTrick: a.waitTrick,
        askOpen: s.askOpen || a.node.id === "ask",
      };
    }
    case "enterAi":
      return {
        ...s, ...pushHist(s), node: "ai", visit: s.visit + 1, lineId: s.lineId + 1, lines: [], idx: 0, now: "", instant: false,
        lineDone: false, chipsReady: false, leaving: false, stack: s.ai ? s.stack : s.node ? [...s.stack, s.node] : s.stack,
        tint: false, chips: [], ai: true, waitTrick: false, askOpen: true,
      };
    case "next": {
      const idx = s.idx + 1;
      if (idx >= s.lines.length) return s;
      return { ...s, ...pushHist(s), idx, now: s.lines[idx], lineId: s.lineId + 1, lineDone: false };
    }
    case "lineDone":
      return a.lineId === s.lineId ? { ...s, lineDone: true, now: s.ai && a.text !== undefined ? a.text : s.now } : s;
    case "chipsReady":
      return a.visit === s.visit ? { ...s, chipsReady: true } : s;
    case "leaving":
      return { ...s, leaving: true };
    case "goneClear":
      return s.gone?.id === a.id ? { ...s, gone: null } : s;
    case "askOpen":
      return s.askOpen ? s : { ...s, askOpen: true };
  }
}

interface NavOptions {
  instant?: boolean;
  /** Going back: use this stack, no trick, last line only. */
  pop?: boolean;
  stack?: string[];
}

export interface AiView {
  text: string;
  final: boolean;
  thinking: boolean;
}

/** The scripted dialogue tree plus the free-typed (Groq) turns, with the history stack behind the back button. */
export function useConversation(chat: DitoChat, started: boolean, reduced: boolean) {
  const [s, dispatch] = useReducer(reduce, INITIAL);
  const [typing, setTyping] = useState(false);
  const [skipToken, setSkipToken] = useState(0);
  const column = useRef<HTMLDivElement>(null);
  const live = useRef({ s, chat, reduced });
  const timer = useRef(0);
  const pendingAsk = useRef(false);
  const rootAt = useRef(-1);

  useEffect(() => {
    live.current = { s, chat, reduced };
  });

  const later = useCallback((ms: number, fn: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  }, []);

  const nextRootLine = () => {
    let i = Math.floor(Math.random() * ROOT_LINES.length);
    if (i === rootAt.current) i = (i + 1) % ROOT_LINES.length;
    rootAt.current = i;
    return ROOT_LINES[i];
  };

  const navigate = useCallback((id: string, o: NavOptions = {}) => {
    const { s: cur, chat: c, reduced: rm } = live.current;
    const node = getNode(id);
    if (cur.ai && c.phase !== "idle") c.stream(); // leaving a reply mid-stream: stop it
    let lines = id === "root" ? [nextRootLine()] : node.lines;
    if (o.pop && lines.length > 1) lines = lines.slice(-1);
    const stack = o.stack ?? (cur.node ? [...cur.stack, cur.node === "ai" ? "ask" : cur.node === "open" ? "root" : cur.node] : cur.stack);
    // body language: the node's trick starts with its first line; moving on from sleep wakes him
    const asleep = tricks.get() === "sleep";
    if (!o.pop && node.trick) {
      if (!(node.trick === "sleep" && ((id === "night" && asleep) || (id === "wake" && !asleep)))) tricks.play(node.trick);
    } else if (asleep && id !== "night") tricks.done();
    dispatch({ t: "enter", node, lines, instant: rm || !!o.instant, stack, waitTrick: !o.pop && !!node.trick && node.trick !== "sleep", pop: !!o.pop });
  }, []);

  // start / reset (header logo)
  useEffect(() => {
    if (!started) {
      window.clearTimeout(timer.current);
      dispatch({ t: "reset" });
      return;
    }
    const t = window.setTimeout(() => {
      if (pendingAsk.current) {
        pendingAsk.current = false;
        navigate("ask", { stack: ["root"] });
        requestAnimationFrame(() => live.current.chat.inputRef.current?.focus());
      } else navigate("open", { stack: [] });
    }, START_LEAD);
    return () => window.clearTimeout(t);
  }, [started, navigate]);

  // a free-typed (or spoken) turn starts a live reply line
  const seenTurn = useRef(chat.turn);
  useEffect(() => {
    if (chat.turn === seenTurn.current) return;
    seenTurn.current = chat.turn;
    if (!started) return;
    window.clearTimeout(timer.current);
    dispatch({ t: "enterAi" });
  }, [chat.turn, started]);

  // the fading old history line leaves the DOM
  const goneId = s.gone?.id;
  useEffect(() => {
    if (goneId === undefined) return;
    const t = window.setTimeout(() => dispatch({ t: "goneClear", id: goneId }), GONE_MS);
    return () => window.clearTimeout(t);
  }, [goneId]);

  // sequencer: next line after a gap, or the chips once the last line (and its trick) is over
  useEffect(() => {
    if (!s.node || !s.lineDone) return;
    if (s.idx < s.lines.length - 1) {
      const t = window.setTimeout(() => dispatch({ t: "next" }), lineGap(s.lines[s.idx].length));
      return () => window.clearTimeout(t);
    }
    const visit = s.visit;
    let t = 0;
    let off = () => {};
    const reveal = () => {
      off();
      window.clearTimeout(t);
      t = window.setTimeout(() => dispatch({ t: "chipsReady", visit }), CHIPS_DELAY);
    };
    if (s.waitTrick && tricks.get() !== null) {
      const max = window.setTimeout(reveal, TRICK_WAIT_MAX);
      const un = tricks.subscribe(() => tricks.get() === null && reveal());
      off = () => (window.clearTimeout(max), un());
    } else reveal();
    return () => (off(), window.clearTimeout(t));
  }, [s.node, s.lineDone, s.lineId, s.idx, s.lines, s.visit, s.waitTrick]);

  // the live reply (typed in a field, or spoken)
  const ai: AiView = (() => {
    const mic = chat.error && /microphone/i.test(chat.reply);
    const failed = chat.error || (chat.phase === "idle" && chat.reply === "");
    const text = (failed && !mic ? AI_ERROR_LINE : chat.reply).replace(/\*/g, "");
    return { text: onlyBearEmoji(text), final: chat.phase === "idle", thinking: chat.phase === "thinking" };
  })();
  const aiFailed = chat.error || (chat.phase === "idle" && chat.reply === "");
  const chips = s.ai ? (aiFailed ? AI_ERROR_CHIPS : AI_CHIPS) : s.chips;

  // the bear talks (and the music ducks) while a line types or a reply streams / is spoken
  const talking = typing || chat.phase === "streaming" || chat.speaking;
  useEffect(() => {
    talk.set(talking);
    moods.set({ speaking: talking });
  }, [talking]);
  useEffect(
    () => () => {
      talk.set(false);
      moods.set({ speaking: false });
    },
    [],
  );

  // chips: a click fades them, then the next node starts
  const pick = useCallback(
    (chip: Chip) => {
      const cur = live.current;
      if (cur.s.leaving) return;
      dispatch({ t: "leaving" });
      column.current?.focus({ preventScroll: true });
      if (chip.to === "ask") {
        dispatch({ t: "askOpen" });
        cur.chat.inputRef.current?.focus(); // inside the click: keeps the iOS keyboard gesture
      }
      later(CHIPS_LEAVE, () => (chip.to === "retry" ? live.current.chat.retry() : navigate(chip.to)));
    },
    [later, navigate],
  );

  const back = useCallback(() => {
    const { stack } = live.current.s;
    if (!stack.length) return;
    navigate(stack[stack.length - 1], { pop: true, instant: true, stack: stack.slice(0, -1) });
  }, [navigate]);

  const restart = useCallback(() => navigate("open", { stack: [] }), [navigate]);

  /** Header "Talk to Ditó": jump to the ask state and focus the input (before the start: land there once the dialogue begins). */
  const openAsk = useCallback(() => {
    const cur = live.current.s;
    if (!cur.node) {
      pendingAsk.current = true;
      return;
    }
    dispatch({ t: "askOpen" });
    live.current.chat.inputRef.current?.focus();
    if (cur.node !== "ask" && cur.node !== "ai") navigate("ask");
  }, [navigate]);

  const skip = useCallback(() => setSkipToken((n) => n + 1), []);
  const lineDone = useCallback((lineId: number, text?: string) => dispatch({ t: "lineDone", lineId, text }), []);

  return {
    s, ai, chips, typing, skipToken, column, canBack: s.stack.length > 0,
    setTyping, lineDone, skip, pick, back, restart, openAsk,
  };
}
export type Conversation = ReturnType<typeof useConversation>;
