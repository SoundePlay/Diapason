import type { StripState } from "./state";

type Filters = { hpf: BiquadFilterNode; lpf: BiquadFilterNode; bands: BiquadFilterNode[] };
type ToneState = Pick<StripState, "hpf" | "lpf" | "eq">;

let shadow: Filters | null = null;

function createShadow(bandCount: number): Filters {
  const ctx = new OfflineAudioContext(1, 128, 48000);
  const filters = { hpf: ctx.createBiquadFilter(), lpf: ctx.createBiquadFilter(), bands: Array.from({ length: bandCount }, () => ctx.createBiquadFilter()) };
  filters.lpf.type = "lowpass";
  filters.lpf.Q.value = -3.01;
  filters.hpf.type = "highpass";
  filters.hpf.Q.value = 0.707;
  return filters;
}

function activeFilters({ hpf, lpf, eq }: ToneState, filters: Filters) {
  const active: BiquadFilterNode[] = [];
  if (hpf.on) {
    filters.hpf.frequency.value = hpf.freqHz;
    active.push(filters.hpf);
  }
  if (lpf.on) {
    filters.lpf.frequency.value = lpf.freqHz;
    active.push(filters.lpf);
  }
  if (!eq.on) return active;
  eq.bands.forEach((band, i) => {
    const filter = filters.bands[i];
    filter.type = band.type;
    filter.frequency.value = band.freqHz;
    filter.gain.value = band.gainDb;
    filter.Q.value = band.q;
    active.push(filter);
  });
  return active;
}

export function stripResponseDb(state: ToneState, freqs: Float32Array<ArrayBuffer>): Float32Array {
  shadow ??= createShadow(state.eq.bands.length);
  const total = new Float32Array(freqs.length);
  const magnitude = new Float32Array(freqs.length);
  const phase = new Float32Array(freqs.length);
  for (const filter of activeFilters(state, shadow)) {
    filter.getFrequencyResponse(freqs, magnitude, phase);
    for (let i = 0; i < total.length; i++) total[i] += 20 * Math.log10(magnitude[i]);
  }
  return total;
}
