import { Ear, Eye, Layers, Mic, Scissors, SlidersHorizontal, Target, Volume2, Zap, type LucideIcon } from "lucide-react";
import type { ModuleId } from "./api/types";

interface ModuleMeta {
  icon: LucideIcon;
  /** Tile background — sampled from the spectrum gradient for the frequency
   * zone each module trains on (see docs/ARCHITECTURE.md "signature"). */
  tileClass: string;
}

export const MODULE_META: Record<ModuleId, ModuleMeta> = {
  "choir-tessitura": { icon: Mic, tileClass: "tile--choir" },
  "instrument-recognition": { icon: Volume2, tileClass: "tile--instruments" },
  "instrument-role": { icon: Target, tileClass: "tile--role" },
  "presence-detection": { icon: Eye, tileClass: "tile--presence" },
  "frequency-id": { icon: SlidersHorizontal, tileClass: "tile--spectrum" },
  "drum-eq-match": { icon: Layers, tileClass: "tile--spectrum" },
  "compression-match": { icon: Zap, tileClass: "tile--neutral" },
  "gate-match": { icon: Scissors, tileClass: "tile--neutral" },
  "effect-id": { icon: Ear, tileClass: "tile--neutral" },
};
