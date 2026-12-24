import { useEffect, useState } from "react";

export interface Source {
  file: string;
  sourceUrl: string;
  license: string;
  author: string;
}

const fetchSources = () =>
  fetch("/audio/SOURCES.json")
    .then((r) => r.json() as Promise<Source[]>)
    .catch((): Source[] => []);

export function useCredits() {
  const [sources, setSources] = useState<Source[] | null>(null);
  useEffect(() => {
    void fetchSources().then(setSources);
  }, []);
  return sources;
}
