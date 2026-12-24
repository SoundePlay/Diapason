import { useEffect, useState } from "react";
import type { FrequencyIdParams } from "../../api/types";
import type { AudioEngine } from "../../audio/AudioEngine";
import { ProbeComparison, type Listen } from "./ProbeComparison";

const startingProbe = ({ sliderRangeHz }: FrequencyIdParams) => (sliderRangeHz ? Math.sqrt(sliderRangeHz[0] * sliderRangeHz[1]) : 1000);

export function useProbeComparison(engine: AudioEngine, params: FrequencyIdParams) {
  const [probeFreq, setProbeFreq] = useState(() => startingProbe(params));
  const [comparison] = useState(() => new ProbeComparison(probeFreq));
  const [listening, setListening] = useState<Listen | null>(null);

  useEffect(() => () => comparison.stop(), [comparison]);

  async function listen(which: Listen) {
    await comparison.listen(engine, params, which);
    setListening(which);
  }

  function tune(frequencyHz: number) {
    setProbeFreq(frequencyHz);
    comparison.tune(frequencyHz);
  }

  function stop() {
    comparison.stop();
    setListening(null);
  }

  return { probeFreq, listening, listen, tune, stop };
}
