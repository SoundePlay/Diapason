import { formatFreq, freqToSliderPosition, sliderPositionToFreq } from "../../audio/AudioEngine";

interface FrequencySliderProps {
  valueHz: number;
  disabled?: boolean;
  onChange: (freqHz: number) => void;
}

/** Log-scale (20 Hz – 20 kHz) frequency slider whose fill IS Diapason's
 * signature spectral gradient (see index.css --spectrum): as the user
 * drags right, more of the violet-to-red spectrum is revealed — the
 * brand's visual identity doubles as the interaction itself. */
export function FrequencySlider({ valueHz, disabled, onChange }: FrequencySliderProps) {
  const position = freqToSliderPosition(valueHz);
  const percent = position * 100;

  return (
    <div>
      <div className="slider-head">
        <span className="slider-label">Ta position</span>
        <span className="slider-value">{formatFreq(valueHz)}</span>
      </div>
      <div className="track-wrap">
        <div className="track">
          <div className="track-mask" style={{ left: `${percent}%` }} />
        </div>
        <div className="thumb" style={{ left: `${percent}%` }} />
        <input
          type="range"
          className="track-input"
          min={0}
          max={1}
          step={0.001}
          value={position}
          disabled={disabled}
          onChange={(e) => onChange(sliderPositionToFreq(Number(e.target.value)))}
          aria-label="Fréquence estimée"
        />
      </div>
      <div className="track-labels">
        <span>20 Hz</span>
        <span>200 Hz</span>
        <span>2 kHz</span>
        <span>20 kHz</span>
      </div>
      <p className="spectrum-note">Le dégradé se révèle au fur et à mesure — grave (violet) à aigu (rouge).</p>
    </div>
  );
}
