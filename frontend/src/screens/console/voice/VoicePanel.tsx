import { FX_TYPES } from "../../../audio/fx/types";
import { DEFAULT_STRIP } from "../../../audio/strip/state";
import { useConsole } from "../context";
import { PaflButton } from "../desk/buttons";
import { Routing } from "../desk/Routing";
import { FxLibrary } from "../library/FxLibrary";
import { fxOf, nameOf } from "../selection";
import { useSelectedStrip } from "../useSelectedStrip";
import { FxEditor } from "./FxEditor";
import { ModuleTabs } from "./ModuleTabs";
import { ModuleView } from "./ModuleView";
import { tabsFor, type Tab } from "./tabs";

function PhoneVoiceControls() {
  const { mix, sel } = useConsole();
  if (sel === "main") return null;
  return (
    <div className="sheet-voice">
      {typeof sel === "number" && <Routing index={sel} />}
      <PaflButton target={sel} name={nameOf(mix, sel)} />
    </div>
  );
}

const resetLabel = (isFx: boolean, isChannel: boolean) => {
  if (isFx) return "Remettre l'effet à zéro";
  return isChannel ? "Remettre la voie à zéro" : "Remettre le bus à zéro";
};

function VoiceHeader({ onTab }: { onTab: (tab: Tab) => void }) {
  const { mix, sel, actions } = useConsole();
  const { change } = useSelectedStrip();
  const fx = fxOf(sel);
  const isChannel = typeof sel === "number";
  const name = nameOf(mix, sel);

  function reset() {
    if (fx !== null) return actions.setFx(fx, { params: FX_TYPES[mix.fx[fx].type].defaults, strip: DEFAULT_STRIP });
    change((s) => (isChannel ? { ...DEFAULT_STRIP, faderDb: s.faderDb, pan: s.pan } : DEFAULT_STRIP));
  }

  return (
    <div className="mx-sel-head">
      <h2>{fx !== null ? `Effet FX ${fx + 1} : ${name}` : `Traitement : ${name}`}</h2>
      <FxLibrary onTab={onTab} />
      <button type="button" className="cs-in" onClick={reset}>
        {resetLabel(fx !== null, isChannel)}
      </button>
    </div>
  );
}

export interface VoiceView {
  tab: Tab;
  onTab: (tab: Tab) => void;
  focus: number | null;
  onFocus: (band: number) => void;
}

export function VoicePanel({ tab, onTab, focus, onFocus }: VoiceView) {
  const { mix, sel, phone } = useConsole();
  const { state } = useSelectedStrip();
  const channel = typeof sel === "number" ? mix.channels[sel] : null;
  const view = tabsFor(state, channel).some(([key]) => key === tab) ? tab : "eq";
  const fx = fxOf(sel);
  return (
    <>
      {phone && <PhoneVoiceControls />}
      <VoiceHeader onTab={onTab} />
      {fx !== null && <FxEditor index={fx} />}
      <ModuleTabs state={state} channel={channel} view={view} onView={onTab} />
      <ModuleView view={view} focus={focus} onFocus={onFocus} />
    </>
  );
}
