export interface Hit {
  clip: Float32Array[];
  at: number;
  gain: number;
}

const SILENCE = 1e-4;

export function place(hits: Hit[], length: number, master = 1) {
  return [0, 1].map((c) => {
    const out = new Float32Array(length);
    for (const { clip, at, gain } of hits) {
      const samples = clip[c];
      const level = gain * master;
      const end = Math.min(samples.length, length - at);
      for (let i = Math.max(0, -at); i < end; i++) out[at + i] += level * samples[i];
    }
    return out;
  });
}

export function retune(clip: Float32Array[], semitones: number) {
  if (!semitones) return clip;
  const rate = 2 ** (semitones / 12);
  return clip.map((samples) =>
    Float32Array.from({ length: Math.floor((samples.length - 1) / rate) + 1 }, (_, i) => {
      const x = i * rate;
      const k = Math.floor(x);
      return samples[k] + (x - k) * ((samples[k + 1] ?? samples[k]) - samples[k]);
    }),
  );
}

const GRAIN = 2048;
const HOP = GRAIN / 2;
const SEEK = 600;

function likeness(samples: Float32Array, a: number, b: number) {
  let dot = 0;
  let energy = 1e-9;
  for (let i = 0; i < HOP; i += 4) {
    const x = samples[a + i] ?? 0;
    dot += x * (samples[b + i] ?? 0);
    energy += x * x;
  }
  return dot / Math.sqrt(energy);
}

function stretch(clip: Float32Array[], factor: number) {
  const length = Math.ceil(clip[0].length * factor);
  const out = clip.map(() => new Float32Array(length));
  let last = -HOP;
  for (let at = 0; at < length; at += HOP) {
    const aimed = Math.round(at / factor);
    let best = aimed;
    if (at) {
      let score = -Infinity;
      for (let from = Math.max(0, aimed - SEEK); from <= aimed + SEEK; from += 4) {
        const found = likeness(clip[0], from, last + HOP);
        if (found > score) [score, best] = [found, from];
      }
    }
    for (let i = 0; i < GRAIN && at + i < length; i++) {
      const fade = at || i >= HOP ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / GRAIN) : 1;
      clip.forEach((samples, c) => (out[c][at + i] += fade * (samples[best + i] ?? 0)));
    }
    last = best;
  }
  return out;
}

export function transpose(clip: Float32Array[], semitones: number) {
  if (!semitones) return clip;
  return retune(stretch(clip, 2 ** (semitones / 12)), semitones).map((samples) => {
    const same = new Float32Array(clip[0].length);
    same.set(samples.subarray(0, same.length));
    return same;
  });
}

export function trimmed(clip: Float32Array[]) {
  let end = 0;
  for (const samples of clip) {
    let i = samples.length;
    while (i > end && Math.abs(samples[i - 1]) < SILENCE) i--;
    end = i;
  }
  return clip.map((samples) => samples.subarray(0, end));
}
