import { useState } from "react";
import { usePhone } from "../../hooks/usePhone";
import { INITIAL_MIX } from "./challenges";
import { useMixActions } from "./mixActions";
import { PendingSave } from "./PendingSave";
import type { Sel } from "./selection";
import { savedMix } from "./store";
import { useChallenge } from "./useChallenge";
import { useMixPersistence } from "./useMixPersistence";
import { useOwnTracks } from "./useOwnTracks";
import { usePlayback } from "./usePlayback";
import { useScenes } from "./useScenes";
import type { Tab } from "./voice/tabs";

export type SheetName = "voice" | "lanes" | "table" | null;

export function useConsoleState() {
  const [mix, setMix] = useState(() => savedMix("demo", INITIAL_MIX));
  const [sel, setSel] = useState<Sel>(0);
  const [bank, setBank] = useState(0);
  const [tab, setTab] = useState<Tab>("in");
  const [focus, setFocus] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const phone = usePhone();
  const actions = useMixActions(setMix);
  const { playback, ...transport } = usePlayback(mix, sel);
  const [pending] = useState(() => new PendingSave());
  const challenge = useChallenge({ setMix, setSel, flush: pending.flush });
  const scenes = useScenes(mix, setMix);
  const ownTracks = useOwnTracks({
    flush: pending.flush,
    load(buffers, next) {
      playback.load(buffers);
      challenge.leave();
      setSel(0);
      setBank(0);
      setMix(next);
    },
  });
  useMixPersistence(pending, mix, ownTracks.own ? "own" : "demo", challenge.index !== null || !!ownTracks.own?.song);

  function pick(next: Sel) {
    setSel(next);
    if (phone) setSheet("voice");
  }

  function reset() {
    if (challenge.current) challenge.load(challenge.index);
    else setMix(ownTracks.own?.mix ?? INITIAL_MIX);
  }

  return {
    value: { mix, actions, sel, pick, phone, own: !!ownTracks.own, playback, solo: transport.solo },
    transport,
    ownTracks,
    challenge,
    scenes,
    bank,
    setBank,
    voice: { tab, onTab: setTab, focus, onFocus: setFocus },
    sheet,
    setSheet,
    reset,
  };
}
