import { FADER_MIN_DB } from "../../../audio/strip/state";
import { Knob } from "../../../components/knob/Knob";
import { useConsole } from "../context";
import { Section } from "../controls/Section";
import { sendSpec } from "../knobSpecs";

function SendKnob({ label, value, onChange }: { label: string; value: number; onChange: (db: number) => void }) {
  return <Knob {...sendSpec(label)} value={value} defaultValue={FADER_MIN_DB} onChange={onChange} />;
}

const replaceAt = <T,>(list: T[], i: number, value: T) => list.map((item, j) => (j === i ? value : item));

export function SendsSections({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  const { aux, sends } = mix.channels[index];
  return (
    <>
      <Section title="Retours" help="aux">
        {mix.aux.map((bus, k) => (
          <SendKnob key={k} label={bus.name} value={aux[k]} onChange={(v) => actions.setChannel(index, { aux: replaceAt(aux, k, v) })} />
        ))}
      </Section>
      <Section title="Envois FX" help="sends">
        {mix.fx.map((bus, k) => (
          <SendKnob key={k} label={bus.name} value={sends[k]} onChange={(v) => actions.setChannel(index, { sends: replaceAt(sends, k, v) })} />
        ))}
      </Section>
    </>
  );
}

export function MuteGroupsSection({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  const { mutes } = mix.channels[index];
  return (
    <Section title="Groupes de mute" help="muteGroups">
      {mutes.map((on, g) => (
        <button
          key={g}
          type="button"
          className={`cs-in${on ? " active" : ""}`}
          aria-pressed={on}
          aria-label={`Voie dans le groupe de mute ${g + 1}`}
          onClick={() => actions.setChannel(index, { mutes: replaceAt(mutes, g, !on) })}
        >
          M{g + 1}
        </button>
      ))}
    </Section>
  );
}
