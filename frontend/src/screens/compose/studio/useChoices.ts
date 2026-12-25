import { useEffect, useState } from "react";
import type { Instrument } from "../../../api/studio";
import { MAX_BARS, PARTS, STEPS_PER_BAR, withMotif, type DrumPattern } from "../../../audio/drumGrid";
import type { ScoreNote } from "../../../audio/hum/rhythm";

const KEY = "diapason-studio";

export interface Voicing {
  instrument: Instrument;
  volume: number;
  muted: boolean;
  tune?: number;
}

export interface TrackPattern extends Voicing {
  id: number;
  bars: number;
  notes: ScoreNote[];
}

export interface StudioChoices {
  pattern: DrumPattern;
  kit: Instrument;
  melody: Voicing;
  tracks: TrackPattern[];
  voiceTune?: number;
  lyrics?: string[];
}

const DEFAULTS: StudioChoices = {
  pattern: { bars: 1, rows: withMotif("Rock") },
  kit: { soundfont: "fluidr3", bank: 128, program: 0 },
  melody: { instrument: { soundfont: "fluidr3", bank: 0, program: 0 }, volume: 1, muted: false },
  tracks: [],
};

function restore(): StudioChoices {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)!) as StudioChoices;
    const whole = saved.pattern.rows.length === PARTS.length && saved.pattern.rows.every((r) => r.steps.length === MAX_BARS * STEPS_PER_BAR);
    return whole && saved.melody.instrument && Array.isArray(saved.tracks) ? saved : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function useChoices() {
  const [choices, setChoices] = useState(restore);
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(choices)), [choices]);
  return [choices, setChoices] as const;
}
