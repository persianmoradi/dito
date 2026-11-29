import { SR, type DitoChat } from "../useDitoChat.ts";

const MicIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3.5" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
  </svg>
);

/** The always-present free-type line: a bare underline until "Ask me anything" opens it (wider, mic shown). */
export function AskLine({ chat, open }: { chat: DitoChat; open: boolean }) {
  const { input, setInput, listening, noKey, send, inputRef } = chat;
  const canMic = !!SR && !noKey;
  return (
    <form
      className={`ask-line ${open ? "is-open" : ""} ${listening ? "is-listening" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        void send(input);
      }}
    >
      <input
        ref={inputRef}
        id="dito-input"
        className="ask-line__input"
        type="text"
        enterKeyHint="send"
        autoComplete="off"
        maxLength={400}
        value={input}
        readOnly={listening}
        aria-label="Say something to Ditó"
        placeholder={listening ? "Listening…" : open ? "Ask me anything…" : "type to Ditó…"}
        onChange={(e) => setInput(e.target.value)}
      />
      {canMic && (open || listening) && (
        <button
          type="button"
          className="ask-line__mic"
          aria-pressed={listening}
          aria-label={listening ? "Stop listening" : "Talk to Ditó"}
          title="Hold to talk"
          onPointerDown={(e) => {
            if (e.pointerType !== "touch") {
              e.currentTarget.setPointerCapture(e.pointerId);
              chat.startMic();
            }
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== "touch") chat.stopMic();
          }}
          onPointerCancel={chat.stopMic}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            const t = (e.nativeEvent as PointerEvent).pointerType;
            if (t === "touch" || !t) chat.toggleMic();
          }}
        >
          <MicIcon />
        </button>
      )}
    </form>
  );
}
