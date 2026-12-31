import { FX_TYPES } from "../../../audio/fx/types";
import { peakOf } from "../../../audio/levels";
import { effectiveFaderDb, type BusState, type ChannelState, type MixState } from "../../../audio/mixer/state";
import { COMP_MODELS, FADER_MIN_DB, GEQ_FREQS, type StripState } from "../../../audio/strip/state";
import { db, fader, geqBand, hz, pan } from "../format";
import { COMP_OUTPUT, COMP_RATIO, COMP_TIMING, compThreshold, FX_KNOBS, LIMITER_KNOBS, MODULES, moduleKnobs, type KnobShape, type ModuleKey } from "../knobSpecs";

const list = (parts: (string | false)[]) => parts.filter(Boolean).join(" ; ");

const knobs = (specs: (KnobShape & { key: string })[], values: object) =>
  specs.map((k) => `${k.label} ${k.format((values as Record<string, number>)[k.key])}`).join(", ");

const modules = (strip: StripState) =>
  (Object.keys(MODULES) as ModuleKey[]).map((key) => strip[key].on && `${MODULES[key].title} (${knobs(moduleKnobs(key, strip[key]), strip[key])})`);

function eq({ eq: { on, bands } }: StripState) {
  const moved = bands.filter((b) => b.gainDb !== 0);
  return on && moved.length > 0 && `EQ : ${moved.map((b) => `${b.type} ${hz(b.freqHz)} ${db(b.gainDb)} Q ${b.q.toFixed(1)}`).join(", ")}`;
}

function deq({ deq: { on, bands } }: StripState) {
  return on && `EQ dynamique : ${bands.filter((b) => b.on).map((b) => `${hz(b.freqHz)} seuil ${db(b.thresholdDb)} jusqu'à −${b.rangeDb} dB`).join(", ")}`;
}

function geq({ geq: { on, gainsDb } }: StripState) {
  const moved = gainsDb.flatMap((gain, i) => (gain === 0 ? [] : [`${geqBand(GEQ_FREQS[i])} ${db(gain)}`]));
  return on && moved.length > 0 && `GEQ : ${moved.join(", ")}`;
}

const comp = ({ comp: c }: StripState) =>
  c.on && `Compresseur ${COMP_MODELS[c.model].label} (${knobs([compThreshold("Seuil"), COMP_RATIO, ...COMP_TIMING, ...COMP_OUTPUT], c)})`;

const processing = (s: StripState) =>
  list([
    s.trimDb !== 0 && `Gain d'entrée ${db(s.trimDb)}`,
    s.polarity && "Polarité inversée",
    ...modules(s),
    eq(s),
    deq(s),
    comp(s),
    geq(s),
    s.limiter.on && `Limiteur (${knobs(LIMITER_KNOBS, s.limiter)})`,
  ]);

function fileLevels(buffer: AudioBuffer) {
  let peak = 0;
  let sum = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c);
    peak = Math.max(peak, peakOf(samples));
    for (const v of samples) sum += v * v;
  }
  const rms = Math.sqrt(sum / (buffer.length * buffer.numberOfChannels));
  return `fichier : crête ${db(20 * Math.log10(peak || 1e-6))}, moyenne ${db(20 * Math.log10(rms || 1e-6))}`;
}

function sends(mix: MixState, c: ChannelState) {
  const open = (levels: number[], names: { name: string }[]) =>
    levels.flatMap((level, i) => (level > FADER_MIN_DB ? [`${names[i].name} ${db(level)}`] : []));
  const all = [...open(c.sends, mix.fx), ...open(c.aux, mix.aux)];
  return all.length > 0 && `Envois : ${all.join(", ")}`;
}

function channelLine(mix: MixState, i: number, buffer: AudioBuffer, shift: number) {
  const c = mix.channels[i];
  const level = effectiveFaderDb(mix, i);
  return `${i + 1}. ${c.name} — ${list([
    level <= FADER_MIN_DB ? "coupée" : `fader ${fader(level)}`,
    `pan ${pan(c.strip.pan)}`,
    c.route !== "lr" && `vers ${mix.groups[c.route === "g1" ? 0 : 1].name}`,
    fileLevels(buffer),
    shift !== 0 && `décalée de ${shift.toFixed(1)} s`,
    processing(c.strip),
    sends(mix, c),
  ])}`;
}

const busLine = (bus: BusState & { strip: StripState }) =>
  `${bus.name} — ${list([bus.mute ? "coupé" : `fader ${fader(bus.faderDb)}`, processing(bus.strip)])}`;

const used = (mix: MixState, field: "sends" | "aux", i: number) => mix.channels.some((c) => c[field][i] > FADER_MIN_DB);

function busLines(mix: MixState) {
  return [
    ...mix.groups.filter((_, g) => mix.channels.some((c) => c.route === `g${g + 1}`)).map(busLine),
    ...mix.fx.flatMap((f, i) =>
      used(mix, "sends", i) ? [`${busLine(f)} ; ${knobs(FX_TYPES[f.type].params.map((key) => ({ key, ...FX_KNOBS[key] })), f.params)}`] : [],
    ),
    ...mix.aux.filter((_, i) => used(mix, "aux", i)).map(busLine),
    busLine(mix.main),
  ];
}

export function mixSummary(mix: MixState, buffers: AudioBuffer[], shifts: number[], goal: string) {
  return [
    "J'apprends le mixage sur un simulateur de console. Tu n'entends pas le son : tu n'as que mes réglages et les niveaux des fichiers.",
    `Ce que je cherchais : ${goal.trim() || "(je ne l'ai pas précisé)"}`,
    "Pose-moi d'abord des questions sur ce que j'entends. Signale ce qui te paraît risqué et explique pourquoi, sans me donner les valeurs à régler.",
    "",
    "Pistes :",
    ...mix.channels.map((_, i) => channelLine(mix, i, buffers[i], shifts[i] ?? 0)),
    "",
    "Bus :",
    ...busLines(mix),
  ].join("\n");
}
