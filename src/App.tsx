import { useCallback, useState } from "react";
import { useMusic } from "./audio.ts";
import { BackButton } from "./components/BackButton.tsx";
import { Dialogue } from "./components/Dialogue.tsx";
import { Header } from "./components/Header.tsx";
import { Intro } from "./components/Intro.tsx";
import { SoundPill } from "./components/SoundPill.tsx";
import { useConversation } from "./hooks/useConversation.ts";
import { useReducedMotion } from "./hooks/useMedia.ts";
import { useKeyboardViewport } from "./hooks/useVisualViewport.ts";
import { Stage } from "./scene/Stage.tsx";
import { useTrick } from "./tricks.ts";
import { useDitoChat } from "./useDitoChat.ts";

export function App() {
  const reduced = useReducedMotion();
  const music = useMusic(); // arms the audio unlock: the start click is the gesture; the stored preference decides if music plays
  const [introDone, setIntroDone] = useState(false);
  const [started, setStarted] = useState(false);
  const chat = useDitoChat({ muted: !music.on, active: started });
  const conv = useConversation(chat, started, reduced);
  const asleep = useTrick() === "sleep";
  useKeyboardViewport();

  const start = useCallback(() => setStarted(true), []);
  const talk = useCallback(() => {
    if (!introDone) return;
    conv.openAsk();
    if (!started) start();
  }, [conv, introDone, started, start]);
  const home = useCallback(() => {
    chat.stream();
    setStarted(false);
  }, [chat]);

  return (
    <>
      <Header started={started} onHome={home} onTalk={talk} />
      <Stage started={started} reduced={reduced} dim={asleep || conv.s.tint} ready={introDone} onStart={start} />
      <p className={`start-hint ${started || !introDone ? "is-hidden" : ""}`} aria-hidden="true">[click] to start</p>
      <Dialogue conv={conv} chat={chat} reduced={reduced} />
      <BackButton visible={started && conv.canBack} onBack={conv.back} onRestart={conv.restart} />
      <SoundPill music={music} />
      {!introDone && <Intro reduced={reduced} onDone={() => setIntroDone(true)} />}
    </>
  );
}
