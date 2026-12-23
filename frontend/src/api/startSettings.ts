// Where the matching exercises start: no processing at all, so the reference
// ("après") always differs from the student's first setting ("avant").
// grading.check.ts fails if any exercise passes from here without a change.
export const COMPRESSION_START = { thresholdDb: 0, ratio: 1, attackSec: 0.02, releaseSec: 0.2 };
export const GATE_START = { thresholdDb: -40, attackSec: 0.02, holdSec: 0.1, releaseSec: 0.2 };
