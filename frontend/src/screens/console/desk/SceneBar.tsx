import { useConsole } from "../context";
import { Help } from "../help/Help";
import { sameTracks } from "../scenes";
import type { SceneControls } from "../useScenes";

export function SceneBar({ scenes, storing, press, toggleStoring }: SceneControls) {
  const { mix } = useConsole();
  return (
    <div className="mx-set" role="group" aria-label="Scènes">
      <span className="knob-label">Scènes</span>
      {[1, 2, 3, 4].map((slot) => {
        const usable = !!scenes[slot] && sameTracks(scenes[slot], mix);
        return (
          <button
            key={slot}
            type="button"
            className={`cs-in${usable ? " mx-scene--full" : ""}`}
            aria-label={`${storing ? "Enregistrer la" : "Rappeler la"} scène ${slot}`}
            disabled={!storing && !usable}
            onClick={() => press(slot)}
          >
            {slot}
          </button>
        );
      })}
      <button type="button" className={`cs-in${storing ? " active" : ""}`} aria-pressed={storing} onClick={toggleStoring}>
        Enregistrer
      </button>
      <Help topic="scenes" />
    </div>
  );
}
