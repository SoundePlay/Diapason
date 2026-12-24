import { RotateCcw } from "lucide-react";
import { Choices } from "../controls/Choices";
import { useConsole } from "../context";
import { Help } from "../help/Help";
import type { SceneControls } from "../useScenes";
import { BANK } from "./bank";
import { ToggleButton } from "./buttons";
import { ListeningButton } from "./ListeningButton";
import { SceneBar } from "./SceneBar";

function PaflMode() {
  const { mix, actions } = useConsole();
  return (
    <>
      <span className="knob-label">PAFL</span>
      <Choices
        options={[["PFL (avant fader)", false], ["AFL (après fader)", true]]}
        value={!!mix.afl}
        onPick={(afl) => actions.patch({ afl })}
      />
    </>
  );
}

function MuteGroups() {
  const { mix, actions } = useConsole();
  return (
    <div className="mx-set" role="group" aria-label="Groupes de mute">
      <span className="knob-label">Mute</span>
      {mix.muteGroups.map((on, g) => (
        <ToggleButton key={g} on={on} className="cs-in mx-mutegroup" label={`Couper le groupe de mute ${g + 1}`} onClick={() => actions.toggleMuteGroup(g)}>
          {`M${g + 1}`}
        </ToggleButton>
      ))}
      <Help topic="muteGroups" />
    </div>
  );
}

function BankPicker({ bank, onBank }: { bank: number; onBank: (bank: number) => void }) {
  const { mix } = useConsole();
  const count = mix.channels.length;
  if (count <= BANK) return null;
  return (
    <div className="mx-banks" role="group" aria-label="Banques de pistes">
      {Array.from({ length: Math.ceil(count / BANK) }, (_, b) => (
        <button key={b} type="button" className={`cs-in${bank === b ? " active" : ""}`} aria-pressed={bank === b} onClick={() => onBank(b)}>
          Pistes {b * BANK + 1}–{Math.min(count, (b + 1) * BANK)}
        </button>
      ))}
    </div>
  );
}

interface DeskToolsProps {
  scenes: SceneControls;
  bank: number;
  onBank: (bank: number) => void;
  onReset: () => void;
}

export function DeskTools({ scenes, bank, onBank, onReset }: DeskToolsProps) {
  return (
    <div className="mx-tools">
      <PaflMode />
      <ListeningButton />
      <MuteGroups />
      <SceneBar {...scenes} />
      <button type="button" className="cs-in console-reset" onClick={onReset}>
        <RotateCcw className="icon" size={13} />
        Tout remettre à zéro
      </button>
      <BankPicker bank={bank} onBank={onBank} />
    </div>
  );
}
