export type Wire = [AudioNode, AudioNode];

const has = (wires: Wire[], [a, b]: Wire) => wires.some(([x, y]) => x === a && y === b);

export function repatch(current: Wire[], next: Wire[]) {
  for (const wire of current) if (!has(next, wire)) wire[0].disconnect(wire[1]);
  for (const wire of next) if (!has(current, wire)) wire[0].connect(wire[1]);
  return next;
}
