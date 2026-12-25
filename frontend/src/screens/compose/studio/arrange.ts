import { presetName, studioStem, type StemRequest, type StudioFont } from "../../../api/studio";
import { place, retune, transpose, trimmed, type Hit } from "../../../audio/clips";
import { hitNote, hitSteps, loopSteps, PARTS, STEPS_PER_BAR } from "../../../audio/drumGrid";
import { stepSeconds, type ScoreNote } from "../../../audio/hum/rhythm";
import { RATE } from "../../../audio/master";
import type { Take } from "../HumResult";
import type { StudioChoices } from "./useChoices";

const TAIL_SECONDS = 2;
const HIT_BPM = 120;
const MIX_GAIN = 0.7;

export interface Setup extends StudioChoices {
  fonts: StudioFont[];
  take: Take;
  score: ScoreNote[];
  from: number;
  bpm: number;
  origin: number;
}

export interface Layer {
  name: string;
  hits: Hit[];
  loop: Hit[];
}

interface Event {
  clip: Float32Array[];
  step: number;
  gain: number;
}

const shifted = (midi: number, tune = 0) => Math.min(127, Math.max(0, midi + tune));

let lastVoice: { take: Take; tune: number; clip: Float32Array[] } | null = null;

function voiceOf(take: Take, tune: number) {
  if (lastVoice?.take !== take || lastVoice.tune !== tune) lastVoice = { take, tune, clip: transpose(take.channels, tune) };
  return lastVoice.clip;
}

async function clipOf(request: StemRequest) {
  const buffer = await studioStem(request);
  return trimmed([0, 1].map((c) => buffer.getChannelData(c)));
}

function tile(events: Event[], period: number, first: number, end: number, stepSamples: number, offset: number) {
  const hits: Hit[] = [];
  for (let cycle = first; cycle < end; cycle += period) {
    for (const { step, ...event } of events) if (cycle + step < end) hits.push({ ...event, at: Math.round(offset + (cycle + step) * stepSamples) });
  }
  return hits;
}

export async function arrange({ fonts, take, score, from, bpm, origin, pattern, kit, melody, tracks, voiceTune = 0 }: Setup) {
  const step = stepSeconds(bpm);
  const start = origin + from * step;
  const length = take.channels[0].length + TAIL_SECONDS * RATE;
  const total = Math.ceil((take.channels[0].length / RATE - start) / step);
  const looped = Math.max(loopSteps(pattern), ...tracks.map((t) => t.bars * STEPS_PER_BAR));
  const layer = (name: string, events: Event[], period: number): Layer => ({
    name,
    hits: tile(events, period, 0, total, step * RATE, start * RATE),
    loop: tile(events, period, -looped, looped, step * RATE, 0),
  });

  const sung = score.map((n) => ({ pitch: shifted(n.midi, melody.tune), step: n.step - from, steps: n.steps, velocity: Math.round(n.velocity) }));
  const lead =
    melody.muted || !sung.length
      ? null
      : { name: "Mélodie", loop: [], hits: [{ clip: await clipOf({ ...melody.instrument, drums: false, bpm, notes: sung }), at: Math.round(start * RATE), gain: melody.volume }] };

  const drums = pattern.rows.map(async (row, i) => {
    const steps = hitSteps(row, pattern, loopSteps(pattern));
    if (!steps.length) return null;
    const clip = retune(await clipOf({ ...kit, drums: true, bpm: HIT_BPM, notes: [hitNote(row.key)] }), row.tune);
    return layer(PARTS[i].name, steps.map((s) => ({ clip, step: s, gain: row.volume })), loopSteps(pattern));
  });

  const others = tracks.map(async (track) => {
    const end = track.bars * STEPS_PER_BAR;
    const notes = track.notes.filter((n) => n.step < end).map((n) => ({ pitch: shifted(n.midi, track.tune), step: n.step, steps: Math.min(n.steps, end - n.step), velocity: n.velocity }));
    if (track.muted || !notes.length) return null;
    const clip = await clipOf({ ...track.instrument, drums: false, bpm, notes });
    return layer(presetName(fonts, track.instrument), [{ clip, step: 0, gain: track.volume }], end);
  });

  const sing = { name: "Voix", loop: [], hits: [{ clip: voiceOf(take, voiceTune), at: 0, gain: 1 }] };
  const layers: Layer[] = [sing, lead, ...(await Promise.all([...drums, ...others]))].filter((l) => l !== null);
  return {
    layers,
    length,
    sound: {
      loop: place(layers.flatMap((l) => l.loop), Math.round(looped * step * RATE), MIX_GAIN),
      all: place(layers.flatMap((l) => l.hits), length, MIX_GAIN),
    },
  };
}
