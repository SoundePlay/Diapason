import type { ReactNode } from "react";
import { useConsole } from "../context";
import { MuteGroupsSection, SendsSections } from "./ChannelSends";
import { CompSection } from "./CompSection";
import { DeqSection } from "./DeqSection";
import { DuckSection, GateSection, MultiSection } from "./DynamicsExtras";
import { EqSection } from "./EqSection";
import { GainSection } from "./GainSection";
import { GeqSection } from "./GeqSection";
import { LimiterSection } from "./LimiterSection";
import { ModuleSection } from "./ModuleSection";
import type { Tab } from "./tabs";

function Filters() {
  const { sel } = useConsole();
  return (
    <>
      {typeof sel === "number" && <GainSection />}
      <ModuleSection module="hpf" />
      <ModuleSection module="lpf" />
      <ModuleSection module="delay" />
    </>
  );
}

interface ModuleViewProps {
  view: Tab;
  focus: number | null;
  onFocus: (band: number) => void;
}

export function ModuleView({ view, focus, onFocus }: ModuleViewProps) {
  const { sel } = useConsole();
  const channel = typeof sel === "number" ? sel : null;
  const views: Record<Tab, () => ReactNode> = {
    in: () => <Filters />,
    gate: () => <GateSection />,
    trans: () => <ModuleSection module="trans" />,
    eq: () => <EqSection focus={focus} onFocus={onFocus} />,
    deq: () => <DeqSection />,
    comp: () => <CompSection />,
    multi: () => <MultiSection />,
    sat: () => <ModuleSection module="sat" />,
    trem: () => <ModuleSection module="trem" />,
    duck: () => <DuckSection />,
    geq: () => <GeqSection />,
    limiter: () => <LimiterSection />,
    sends: () => channel !== null && <SendsSections index={channel} />,
    mutes: () => channel !== null && <MuteGroupsSection index={channel} />,
  };
  return <div className="strip">{views[view]()}</div>;
}
