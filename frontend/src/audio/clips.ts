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

export function trimmed(clip: Float32Array[]) {
  let end = 0;
  for (const samples of clip) {
    let i = samples.length;
    while (i > end && Math.abs(samples[i - 1]) < SILENCE) i--;
    end = i;
  }
  return clip.map((samples) => samples.subarray(0, end));
}
