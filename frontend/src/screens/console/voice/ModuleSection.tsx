import type { ReactNode } from "react";
import { DEFAULT_STRIP } from "../../../audio/strip/state";
import { Section } from "../controls/Section";
import { SpecKnobs } from "../controls/SpecKnobs";
import { MODULES, moduleKnobs, type ModuleKey } from "../knobSpecs";
import { useSelectedStrip } from "../useSelectedStrip";

export function ModuleSection({ module, children }: { module: ModuleKey; children?: ReactNode }) {
  const { state, patch, toggle } = useSelectedStrip();
  const spec = MODULES[module];
  const { on } = state[module];
  return (
    <Section title={spec.title} help={spec.help} on={on} onToggle={() => toggle(module)}>
      <SpecKnobs
        specs={moduleKnobs(module, state[module])}
        values={state[module] as unknown as Record<string, number>}
        defaults={DEFAULT_STRIP[module] as unknown as Record<string, number>}
        disabled={!on}
        onChange={(key, value) => patch(module, { [key]: value })}
      />
      {children}
    </Section>
  );
}
