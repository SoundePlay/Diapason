import { useRef } from "react";
import { FX_TYPES, type FxParams, type FxType } from "../../../audio/fx/types";
import { TRACK_BPM } from "../../../audio/stems";
import { Knob } from "../../../components/knob/Knob";
import { useConsole } from "../context";
import { Section } from "../controls/Section";
import type { HelpTopic } from "../help/texts";
import { FX_KNOBS } from "../knobSpecs";
import { tapTempoMs } from "../tempo";

const TEMPO_NOTES: [string, number][] = [["1/4", 1], ["1/8 pointée", 0.75], ["1/8", 0.5]];

const fxHelp = (t: FxType): HelpTopic =>
  t === "sub" ? "sub" : t === "empty" ? "sends" : t === "delay" || t === "pingpong" ? "delay" : t === "chorus" || t === "flanger" || t === "phaser" ? "mod" : "reverb";

function TempoButtons({ onTime }: { onTime: (timeMs: number) => void }) {
  const { own } = useConsole();
  const taps = useRef<number[]>([]);

  function tap() {
    taps.current = [...taps.current, performance.now()].slice(-6);
    const timeMs = tapTempoMs(taps.current);
    if (timeMs) onTime(timeMs);
  }

  return (
    <div className="fx-tempo">
      <button type="button" className="cs-in" onClick={tap}>
        Tap tempo
      </button>
      {!own && <span className="knob-label">Tempo {TRACK_BPM} BPM</span>}
      {!own &&
        TEMPO_NOTES.map(([label, beats]) => (
          <button key={label} type="button" className="cs-in" onClick={() => onTime(Math.round((60000 / TRACK_BPM) * beats))}>
            {label}
          </button>
        ))}
    </div>
  );
}

function TypeSelect({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  return (
    <select
      className="mx-route fx-type"
      aria-label={`Type de l'effet FX ${index + 1}`}
      value={mix.fx[index].type}
      onChange={(e) => {
        const type = e.target.value as FxType;
        actions.setFx(index, { type, name: FX_TYPES[type].label, params: FX_TYPES[type].defaults });
      }}
    >
      {(Object.keys(FX_TYPES) as FxType[]).map((t) => (
        <option key={t} value={t}>
          {FX_TYPES[t].label}
        </option>
      ))}
    </select>
  );
}

function FxParamKnobs({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  const fx = mix.fx[index];
  const setParam = (key: keyof FxParams, value: number) => actions.setFx(index, { params: { ...fx.params, [key]: value } });
  return (
    <>
      {FX_TYPES[fx.type].params.map((key) => {
        const spec = FX_KNOBS[key];
        return (
          <Knob
            {...spec}
            key={key}
            label={key === "decaySec" && fx.type === "gated" ? "Gate" : key === "depth" && fx.type === "sub" ? "Niveau" : spec.label}
            value={fx.params[key]}
            defaultValue={FX_TYPES[fx.type].defaults[key]}
            onChange={(v) => setParam(key, v)}
          />
        );
      })}
      {(fx.type === "delay" || fx.type === "pingpong") && <TempoButtons onTime={(timeMs) => setParam("timeMs", timeMs)} />}
    </>
  );
}

export function FxEditor({ index }: { index: number }) {
  const { mix } = useConsole();
  return (
    <div className="strip">
      <Section title="Type d'effet" help={fxHelp(mix.fx[index].type)}>
        <TypeSelect index={index} />
      </Section>
      <Section title="Réglages" grow>
        <FxParamKnobs index={index} />
      </Section>
    </div>
  );
}
