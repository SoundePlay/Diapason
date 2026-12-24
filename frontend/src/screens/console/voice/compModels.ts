import { BUS_ATTACKS, BUS_RATIOS, BUS_RELEASES, type CompModel, type CompState } from "../../../audio/strip/state";

const nearest = (v: number, steps: number[]) => steps.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

export const MODEL_SNAP: Record<CompModel, (c: CompState) => Partial<CompState>> = {
  standard: () => ({}),
  "16t": () => ({}),
  opto: (c) => ({ ratio: c.ratio >= 6 ? 10 : 3 }),
  bus: (c) => ({
    ratio: nearest(c.ratio, BUS_RATIOS),
    attackSec: nearest(c.attackSec, BUS_ATTACKS),
    releaseSec: nearest(c.releaseSec, BUS_RELEASES),
  }),
};

export const hasRatioKnob = (model: CompModel) => model === "standard" || model === "16t";
