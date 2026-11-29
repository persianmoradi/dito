import { Mark } from "./Mark.tsx";

interface HeaderProps {
  started: boolean;
  onHome: () => void;
  onTalk: () => void;
}

/** Wordmark left (resets to the pre-start state once started), "Talk to Ditó" right. No background, no border. */
export function Header({ started, onHome, onTalk }: HeaderProps) {
  const brand = (
    <>
      <Mark size={22} />
      <span>Ditó</span>
    </>
  );
  return (
    <header className="site-header">
      {started ? (
        <button type="button" className="brand" aria-label="Ditó, back to the start" onClick={onHome}>{brand}</button>
      ) : (
        <span className="brand">{brand}</span>
      )}
      <button type="button" className="talk-link" onClick={onTalk}>
        Talk to Ditó <span aria-hidden="true">↗</span>
      </button>
    </header>
  );
}
