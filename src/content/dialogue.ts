import { slotAt } from "../lib.ts";
import type { TrickId } from "../tricks.ts";

/** One chip: the label the visitor sees and the node it leads to ("retry" is handled by the conversation). */
export interface Chip {
  label: string;
  to: string;
}

export interface DialogueNode {
  id: string;
  /** Played in order; an empty list means "no new line, chips only". */
  lines: string[];
  chips: Chip[];
  /** Fired through `tricks.play` as the first line starts typing. */
  trick?: TrickId;
  /** Tints the backdrop like sleep without a trick. */
  mood?: "sleep";
}

const SOMETHING_ELSE: Chip = { label: "Something else", to: "root" };

export const ROOT_CHIPS: Chip[] = [
  { label: "Who are you?", to: "who" },
  { label: "Do a trick", to: "trick" },
  { label: "Your day", to: "day" },
  { label: "Ask me anything", to: "ask" },
  { label: "Good night", to: "night" },
];

/** Returned-to-root lines (rotated, never the same twice in a row). */
export const ROOT_LINES = ["What next?", "Anything else on your mind?", "Your turn to pick!"] as const;

// start = hour of day (decimal, visitor's local time); `now` completes "Right now I’m ..."
export const SCHEDULE = [
  { time: "06:00", start: 6, now: "stretching, with a very big yawn" },
  { time: "08:00", start: 8, now: "counting windows" },
  { time: "10:30", start: 10.5, now: "waving at planes" },
  { time: "12:30", start: 12.5, now: "dunking a biscuit" },
  { time: "15:00", start: 15, now: "watching pigeons from a safe distance" },
  { time: "18:00", start: 18, now: "spinning, just because" },
  { time: "21:00", start: 21, now: "chatting with the moon" },
  { time: "00:00", start: 0, now: "napping, one ear on the town" },
  { time: "03:00", start: 3, now: "dreaming of very fluffy socks" },
] as const;

type Time = (typeof SCHEDULE)[number]["time"];

const DAY_REPLY: Record<Time, { line: string; trick?: TrickId; mood?: "sleep" }> = {
  "06:00": { line: "Sunrise stretch, with a very big yawn. Aaaah!" },
  "08:00": { line: "Counting windows. I always stop at forty. Then I start again." },
  "10:30": { line: "Waving at planes! Hello, plane!", trick: "wave" },
  "12:30": { line: "Biscuit o’clock. A honey-oat biscuit, dunked in warm milk." },
  "15:00": { line: "Watching pigeons, from a safe distance. A very safe one." },
  "18:00": { line: "Orange hour. A spin, just because.", trick: "spin" },
  "21:00": { line: "Chatting with the moon. She’s a good listener." },
  "00:00": { line: "Naps at midnight, with one ear on the town. Shh.", mood: "sleep" },
  "03:00": { line: "Dreaming of very fluffy socks. Very, very fluffy.", mood: "sleep" },
};

const dayId = (time: string) => `day_${time}`;
const TRICK_PICKS: readonly { id: TrickId; label: string; line: string }[] = [
  { id: "wave", label: "Wave", line: "Hello, to everyone, always." },
  { id: "spin", label: "Spin", line: "One full turn, clouds included. Whee!" },
  { id: "jump", label: "Jump", line: "Up, up... poof!" },
  { id: "dance", label: "Dance", line: "Four beats, one very happy bear. Hum along, I’m a little flat." },
  { id: "hug", label: "Hug", line: "Squeezes you right through the screen. Did you feel it?" },
];

const node = (id: string, lines: string[], chips: Chip[], extra: Partial<DialogueNode> = {}): DialogueNode => ({ id, lines, chips, ...extra });

const NODES: Record<string, DialogueNode> = {};
const add = (n: DialogueNode) => void (NODES[n.id] = n);

add(node("open", ["Hi, I’m Ditó. A small orange teddy who lives on a cloud.", "Oh, you found me! What shall we do?"], ROOT_CHIPS));
add(node("root", [], ROOT_CHIPS));

add(node("who", [
  "I’m a teddy bear, made of soft orange stuffing and one tiny brass ring on a string.",
  "I live on a cloud right above the town. What would you like to know?",
], [
  { label: "What do you like?", to: "likes" },
  { label: "What don’t you like?", to: "dislikes" },
  { label: "What do you do all day?", to: "habits" },
  { label: "Favourites", to: "favourites" },
  SOMETHING_ELSE,
]));
add(node("likes", [
  "Moonlight on warm clouds. Honey-oat biscuits, dunked in warm milk.",
  "And being counted. One boop, two boops. Try it!",
], [{ label: "Do a trick", to: "trick" }, { label: "What don’t you like?", to: "dislikes" }, SOMETHING_ELSE]));
add(node("dislikes", [
  "Being called “just a toy”. I’m a bear, thank you very much.",
  "Also thunderclouds with bad manners, and pigeons who stand too close. Rain on my ears, mostly.",
], [{ label: "What do you like?", to: "likes" }, { label: "Your day", to: "day" }, SOMETHING_ELSE]));
add(node("habits", [
  "I count the lit windows in the town. I lose count at forty and start again, very happy.",
  "I wave at every plane. Even the ones that are really stars.",
], [{ label: "Wave at a plane", to: "t_wave" }, { label: "Your day", to: "day" }, SOMETHING_ELSE]));
add(node("favourites", [
  "My colour is lantern orange at 6:04 pm. My number is seven. My word is poof. Poof!",
], [{ label: "What do you like?", to: "likes" }, SOMETHING_ELSE]));

add(node("trick", ["Ooh, a trick! Pick one."], [...TRICK_PICKS.map((t) => ({ label: t.label, to: `t_${t.id}` })), SOMETHING_ELSE]));
for (const t of TRICK_PICKS) {
  add(node(`t_${t.id}`, [t.line], [{ label: "Another trick", to: "trick" }, SOMETHING_ELSE], { trick: t.id }));
}

add(node("day", ["Want to know what I’m up to? Pick a time."], [
  { label: "Right now", to: "day_now" },
  ...SCHEDULE.map((s) => ({ label: s.time, to: dayId(s.time) })),
  SOMETHING_ELSE,
]));
const DAY_CHIPS: Chip[] = [{ label: "Another time", to: "day" }, SOMETHING_ELSE];
for (const s of SCHEDULE) {
  const r = DAY_REPLY[s.time];
  add(node(dayId(s.time), [r.line], DAY_CHIPS, { trick: r.trick, mood: r.mood }));
}

add(node("ask", ["Ask me anything. Type it, or tell me with the little mic."], [{ label: "Tell me a secret", to: "secret" }, SOMETHING_ELSE]));
add(node("secret", ["My stuffing is a secret. Shh. But I’ll tell you this: I’m very soft."], [{ label: "Ask me anything", to: "ask" }, SOMETHING_ELSE]));

add(node("night", ["Good night. Moonlight on warm clouds... zzz.", "Please whisper. I’m already dreaming."], [{ label: "Wake him up", to: "wake" }, SOMETHING_ELSE], { trick: "sleep", mood: "sleep" }));
add(node("wake", ["Hm? Oh! I was counting windows in my sleep. Hello again!"], [SOMETHING_ELSE], { trick: "sleep" }));

/** Chips after a free-typed reply. */
export const AI_CHIPS: Chip[] = [{ label: "Ask another", to: "ask" }, SOMETHING_ELSE];
export const AI_ERROR_CHIPS: Chip[] = [{ label: "Try again", to: "retry" }, SOMETHING_ELSE];
export const AI_ERROR_LINE = "My cloud wobbled. Try again?";

const OPEN = NODES.open;
const ROOT = NODES.root;

/** Look up a node; `day_now` is built from the visitor's local hour. */
export function getNode(id: string, date: Date = new Date()): DialogueNode {
  if (id === "day_now") {
    const row = SCHEDULE[slotAt(SCHEDULE.map((s) => s.start), date.getHours() + date.getMinutes() / 60)];
    const r = DAY_REPLY[row.time];
    return node("day_now", [`Right now I’m ${row.now}.`], DAY_CHIPS, { trick: r.trick, mood: r.mood });
  }
  return NODES[id] ?? ROOT ?? OPEN;
}
