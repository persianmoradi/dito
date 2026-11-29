import { useCallback } from "react";
import { useTypewriter } from "../hooks/useTypewriter.ts";
import type { Conversation } from "../hooks/useConversation.ts";
import type { DitoChat } from "../useDitoChat.ts";
import { AskLine } from "./AskLine.tsx";
import { Chips } from "./Chips.tsx";

interface LineProps {
  text: string;
  final: boolean;
  instant: boolean;
  reduced: boolean;
  skip: number;
  onTyping: (typing: boolean) => void;
  onDone: (text: string) => void;
}

/** One line of Ditó's speech: typed hidden-rest + typed text + block cursor. The full text sits in a hidden node for screen readers. */
function Line({ text, final, instant, reduced, skip, onTyping, onDone }: LineProps) {
  const { typed, rest, cursor } = useTypewriter({ text, final, instant, skip, onTyping, onDone: () => onDone(text) });
  const calm = reduced ? "is-static" : instant ? "is-off" : "";
  return (
    <>
      <span className="visually-hidden">{final ? text : ""}</span>
      <span className="now__text" aria-hidden="true">
        <span ref={typed} />
        <span ref={cursor} className={`cursor ${calm}`} />
        <span ref={rest} className="now__rest" />
      </span>
    </>
  );
}

interface DialogueProps {
  conv: Conversation;
  chat: DitoChat;
  reduced: boolean;
}

/** `.dialogue`: ghost history line, the current line (aria-live), chips, and the free-type line. */
export function Dialogue({ conv, chat, reduced }: DialogueProps) {
  const { s, ai } = conv;
  const onDone = useCallback((text: string) => conv.lineDone(s.lineId, text), [conv, s.lineId]);
  if (!s.node) return null;
  return (
    <div className="dialogue" ref={conv.column} tabIndex={-1} onClick={conv.skip}>
      <div className="now-wrap">
        <div className="hist-wrap" aria-hidden="true">
          {s.gone && <p key={s.gone.id} className="hist is-gone">{s.gone.text}</p>}
          {s.hist && <p key={s.hist.id} className="hist">{s.hist.text}</p>}
        </div>
        <div className="now" aria-live="polite">
          {s.ai && ai.thinking ? (
            <span className="dots" role="img" aria-label="Thinking"><i /><i /><i /></span>
          ) : (
            <Line
              key={s.lineId}
              text={s.ai ? ai.text : s.now}
              final={s.ai ? ai.final : true}
              instant={s.instant || reduced}
              reduced={reduced}
              skip={conv.skipToken}
              onTyping={conv.setTyping}
              onDone={onDone}
            />
          )}
        </div>
      </div>
      <Chips key={s.visit} chips={conv.chips} ready={s.chipsReady} leaving={s.leaving} onPick={conv.pick} />
      <AskLine chat={chat} open={s.askOpen} />
    </div>
  );
}
