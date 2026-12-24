import { useRef } from "react";
import { HELP, type HelpText, type HelpTopic } from "./texts";

function Bullets({ items }: { items: string[] }) {
  return items.map((x) => <li key={x}>{x}</li>);
}

function Settings({ settings }: { settings: NonNullable<HelpText["settings"]> }) {
  return (
    <>
      <h3>Les réglages</h3>
      <dl>
        {settings.map(([name, what]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function HelpBody({ help, onClose }: { help: HelpText; onClose: () => void }) {
  return (
    <div className="help-body">
      <header>
        <h2>{help.title}</h2>
        <button type="button" className="help-close" onClick={onClose}>
          Fermer
        </button>
      </header>
      <h3>Pourquoi</h3>
      <p>{help.why}</p>
      <h3>Comment le régler</h3>
      <ol>
        <Bullets items={help.how} />
      </ol>
      {help.settings && <Settings settings={help.settings} />}
      <h3>Conséquences et pièges</h3>
      <ul>
        <Bullets items={help.watch} />
      </ul>
    </div>
  );
}

export function Help({ topic, label }: { topic: HelpTopic; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const help: HelpText = HELP[topic];
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className="help-btn" aria-label={`Explications : ${help.title}`} onClick={() => ref.current?.showModal()}>
        {label ?? "?"}
      </button>
      <dialog ref={ref} className="help" aria-label={help.title} onClick={(e) => e.target === ref.current && close()}>
        <HelpBody help={help} onClose={close} />
      </dialog>
    </>
  );
}
