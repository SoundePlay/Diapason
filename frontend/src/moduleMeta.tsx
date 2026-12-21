import { Ear, Eye, Layers, Mic, Scissors, SlidersHorizontal, Target, Volume2, Zap, type LucideIcon } from "lucide-react";
import type { ModuleId } from "./api/types";

export const MODULE_ICON: Record<ModuleId, LucideIcon> = {
  "choir-tessitura": Mic,
  "instrument-recognition": Volume2,
  "instrument-role": Target,
  "presence-detection": Eye,
  "frequency-id": SlidersHorizontal,
  "drum-eq-match": Layers,
  "compression-match": Zap,
  "gate-match": Scissors,
  "effect-id": Ear,
};
