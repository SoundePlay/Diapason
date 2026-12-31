import { useState } from "react";
import { FX_TYPES } from "../../../audio/fx/types";
import { Modal } from "../../../components/Modal";
import { useConsole } from "../context";
import { fxOf, nameOf, updateStrip, type Sel } from "../selection";
import type { Tab } from "../voice/tabs";
import { FX_LIBRARY } from "./presets";

export function FxLibrary({ onTab }: { onTab: (tab: Tab) => void }) {
  const { mix, sel, actions, pick } = useConsole();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(0);
  const [index, setIndex] = useState(0);
  const [slot, setSlot] = useState(0);
  const [target, setTarget] = useState<Sel>(0);
  const { presets } = FX_LIBRARY[category];
  const preset = presets[index];
  const targets: Sel[] = [
    ...mix.channels.map((_, i) => i),
    ...mix.groups.map((_, i): Sel => `g${i}`),
    ...mix.aux.map((_, i): Sel => `a${i}`),
    ...mix.fx.map((_, i): Sel => `fx${i}`),
    "main",
  ];

  function browse() {
    const current = fxOf(sel);
    setSlot(current ?? 0);
    setTarget(current === null ? sel : 0);
    setOpen(true);
  }

  function load() {
    setOpen(false);
    if ("type" in preset) {
      actions.setFx(slot, { type: preset.type, name: preset.name, params: { ...FX_TYPES[preset.type].defaults, ...preset.params } });
      pick(`fx${slot}`);
      return;
    }
    actions.setMix((m) => updateStrip(m, target, (strip) => ({ ...strip, ...preset.insert })));
    pick(target);
    onTab("deq" in preset.insert ? "deq" : "multi");
  }

  return (
    <>
      <button type="button" className="cs-in" onClick={browse}>
        Bibliothèque d'effets
      </button>
      <Modal open={open} title="Bibliothèque d'effets" onClose={() => setOpen(false)}>
        <div className="fx-library">
          <ul className="library-list" aria-label="Types d'effet">
            {FX_LIBRARY.map((entry, i) => (
              <li key={entry.category}>
                <button
                  type="button"
                  className={i === category ? "btn-primary" : "btn-secondary"}
                  aria-pressed={i === category}
                  onClick={() => {
                    setCategory(i);
                    setIndex(0);
                  }}
                >
                  {entry.category}
                </button>
              </li>
            ))}
          </ul>
          <ul className="library-list" aria-label="Réglages">
            {presets.map((entry, i) => (
              <li key={entry.name}>
                <button type="button" className={i === index ? "btn-primary" : "btn-secondary"} aria-pressed={i === index} onClick={() => setIndex(i)}>
                  {entry.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {"type" in preset ? (
          <label className="fx-library-target">
            Charger dans
            <select className="mx-route" value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {mix.fx.map((bus, i) => (
                <option key={i} value={i}>
                  FX {i + 1} : {bus.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="fx-library-target">
            Insérer sur
            <select className="mx-route" value={String(target)} onChange={(e) => setTarget(targets.find((t) => String(t) === e.target.value)!)}>
              {targets.map((t) => (
                <option key={t} value={String(t)}>
                  {fxOf(t) === null ? nameOf(mix, t) : `Retour FX ${fxOf(t)! + 1} : ${nameOf(mix, t)}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <p>{"type" in preset ? "Puis monte l'envoi d'une voie vers cet effet." : "Le traitement se place sur la voie elle-même."}</p>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
            Fermer
          </button>
          <button type="button" className="btn-primary" onClick={load}>
            Charger
          </button>
        </div>
      </Modal>
    </>
  );
}
