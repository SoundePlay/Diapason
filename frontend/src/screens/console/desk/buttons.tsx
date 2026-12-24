import type { Listen } from "../../../audio/mixer/state";
import { useConsole } from "../context";
import type { Sel } from "../selection";

export function ToggleButton({ on, className, label, onClick, children }: { on: boolean; className: string; label: string; onClick: () => void; children: string | number }) {
  return (
    <button type="button" className={`${className}${on ? " active" : ""}`} aria-pressed={on} aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

export function MuteButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <ToggleButton on={on} className="mx-btn mx-mute" label={`Mute ${label}`} onClick={onClick}>
      Mute
    </ToggleButton>
  );
}

export function SelButton({ sel, label, name }: { sel: Sel; label: string; name: string }) {
  const desk = useConsole();
  return (
    <ToggleButton on={desk.sel === sel} className="mx-btn mx-sel" label={`Sel ${label}`} onClick={() => desk.pick(sel)}>
      {desk.phone ? name : "Sel"}
    </ToggleButton>
  );
}

export function PaflButton({ target, name }: { target: Listen; name: string }) {
  const { mix, actions } = useConsole();
  return (
    <ToggleButton on={mix.listen === target} className="mx-btn mx-pafl" label={`PAFL ${name}`} onClick={() => actions.toggleListen(target)}>
      PAFL
    </ToggleButton>
  );
}
