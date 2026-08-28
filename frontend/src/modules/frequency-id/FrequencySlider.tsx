import { formatFreq, freqToSliderPosition, sliderPositionToFreq } from "../../audio/AudioEngine";

interface FrequencySliderProps {
  valueHz: number;
  disabled?: boolean;
  onChange: (freqHz: number) => void;
}

/** Log-scale (20 Hz – 20 kHz) frequency slider — a linear <input type="range">
 * mapped through log2, so equal pixel distance means equal perceived pitch
 * distance (an octave), not equal Hz distance. */
export function FrequencySlider({ valueHz, disabled, onChange }: FrequencySliderProps) {
  const position = freqToSliderPosition(valueHz);

  return (
    <div className="freq-slider">
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={position}
        disabled={disabled}
        onChange={(e) => onChange(sliderPositionToFreq(Number(e.target.value)))}
        aria-label="Fréquence estimée"
      />
      <div className="freq-slider-value">{formatFreq(valueHz)}</div>
    </div>
  );
}
