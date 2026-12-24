import type { ReactNode } from "react";
import { Help } from "../help/Help";
import type { HelpTopic } from "../help/texts";

interface SectionProps {
  title: string;
  help?: HelpTopic;
  on?: boolean;
  onToggle?: () => void;
  wide?: boolean;
  grow?: boolean;
  children: ReactNode;
}

function InButton({ on, onToggle }: { on?: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`cs-in${on ? " active" : ""}`} aria-pressed={on} onClick={onToggle}>
      IN
    </button>
  );
}

export function Section({ title, on, onToggle, wide, grow, help, children }: SectionProps) {
  return (
    <section className={`cs-section${on === false ? " cs-section--off" : ""}${wide ? " cs-section--wide" : ""}${grow ? " cs-section--grow" : ""}`}>
      <header className="cs-head">
        <h2>{title}</h2>
        <div className="cs-head-actions">
          {help && <Help topic={help} />}
          {onToggle && <InButton on={on} onToggle={onToggle} />}
        </div>
      </header>
      <div className="cs-body">{children}</div>
    </section>
  );
}
