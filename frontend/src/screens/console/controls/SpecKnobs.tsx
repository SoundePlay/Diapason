import { Knob } from "../../../components/knob/Knob";
import type { KnobSpec } from "../knobSpecs";

interface SpecKnobsProps<K extends string> {
  specs: KnobSpec<K>[];
  values: Record<K, number>;
  defaults: Record<K, number>;
  disabled?: boolean;
  onChange: (key: K, value: number) => void;
}

export function SpecKnobs<K extends string>({ specs, values, defaults, disabled, onChange }: SpecKnobsProps<K>) {
  return specs.map(({ key, ...spec }) => (
    <Knob key={key} {...spec} value={values[key]} defaultValue={defaults[key]} disabled={disabled} onChange={(v) => onChange(key, v)} />
  ));
}
