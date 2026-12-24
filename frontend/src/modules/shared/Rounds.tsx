import { Fragment, useState, type ReactNode } from "react";

export function Rounds({ children }: { children: (next: () => void) => ReactNode }) {
  const [round, setRound] = useState(0);
  return <Fragment key={round}>{children(() => setRound(round + 1))}</Fragment>;
}
