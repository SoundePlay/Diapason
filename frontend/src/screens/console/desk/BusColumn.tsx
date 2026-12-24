import type { ReactNode } from "react";
import type { Mixer } from "../../../audio/mixer/Mixer";
import type { BusState } from "../../../audio/mixer/state";
import { Help } from "../help/Help";
import type { HelpTopic } from "../help/texts";
import { useConsole } from "../context";
import type { Sel } from "../selection";
import { MuteButton, PaflButton, SelButton } from "./buttons";
import { MixFader } from "./MixFader";
import { useStereoMeters } from "./useStereoMeters";

interface BusColumnProps {
  id: Exclude<Sel, number | "main">;
  kind: string;
  help?: HelpTopic;
  bus: BusState;
  members: (i: number) => boolean;
  faderLabel?: string;
  meterBus: (mixer: Mixer) => Mixer["main"];
  onChange: (patch: Partial<BusState>) => void;
  children?: ReactNode;
}

export function BusColumn({ id, kind, help, bus, members, faderLabel = bus.name, meterBus, onChange, children }: BusColumnProps) {
  const { mix, sel, phone } = useConsole();
  const meters = useStereoMeters(meterBus);
  return (
    <div className={`mx-strip mx-strip--bus${sel === id ? " mx-strip--sel" : ""}`}>
      <span className="mx-kind">{kind}</span>
      {help && <Help topic={help} />}
      {!phone && <span className="mx-name">{bus.name}</span>}
      <span className="mx-members">{mix.channels.filter((_, i) => members(i)).map((c) => c.name).join(", ") || "—"}</span>
      <SelButton sel={id} label={bus.name} name={bus.name} />
      {children}
      <MuteButton on={bus.mute} label={bus.name} onClick={() => onChange({ mute: !bus.mute })} />
      {!phone && <PaflButton target={id} name={bus.name} />}
      <MixFader label={faderLabel} value={bus.faderDb} onChange={(faderDb) => onChange({ faderDb })} meters={meters} />
    </div>
  );
}
