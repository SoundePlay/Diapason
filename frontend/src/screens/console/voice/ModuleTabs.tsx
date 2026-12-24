import type { ChannelState } from "../../../audio/mixer/state";
import type { StripState } from "../../../audio/strip/state";
import { tabsFor, type Tab } from "./tabs";

interface ModuleTabsProps {
  state: StripState;
  channel: ChannelState | null;
  view: Tab;
  onView: (tab: Tab) => void;
}

export function ModuleTabs({ state, channel, view, onView }: ModuleTabsProps) {
  return (
    <div className="cs-tabs" role="group" aria-label="Module à régler">
      {tabsFor(state, channel).map(([key, label, lit]) => (
        <button key={key} type="button" className={`cs-tab${view === key ? " active" : ""}${lit ? " lit" : ""}`} aria-pressed={view === key} onClick={() => onView(key)}>
          {label}
          {lit && <span className="cs-dot" aria-label="allumé" />}
        </button>
      ))}
    </div>
  );
}
