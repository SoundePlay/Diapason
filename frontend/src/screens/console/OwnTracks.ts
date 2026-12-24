import type { MixState } from "../../audio/mixer/state";
import { decodeTracks } from "../../audio/userTracks";
import { INITIAL_MIX, mixFor } from "./challenges";
import { deleteFiles, forgetMix, lastSource, loadFiles, saveFiles, savedMix, saveSource } from "./store";

export interface OwnSession {
  mix: MixState;
  seconds: number;
  cut: boolean;
  skipped: string[];
}

export interface OwnState {
  own: OwnSession | null;
  loading: boolean;
  error: string;
  stored: boolean;
}

export interface Desk {
  load(buffers: AudioBuffer[] | null, mix: MixState): void;
  flush(): void;
}

export const NO_OWN_TRACKS: OwnState = { own: null, loading: false, error: "", stored: false };

export class OwnTracks {
  private state = NO_OWN_TRACKS;
  private restored = false;

  constructor(
    private readonly desk: Desk,
    private readonly publish: (state: OwnState) => void,
  ) {}

  private update(patch: Partial<OwnState>) {
    this.state = { ...this.state, ...patch };
    this.publish(this.state);
  }

  private swap(buffers: AudioBuffer[] | null, own: OwnSession | null, mix: MixState) {
    this.desk.flush();
    saveSource(own ? "own" : "demo");
    this.update({ own });
    this.desk.load(buffers, mix);
  }

  useDemo = () => this.swap(null, null, savedMix("demo", INITIAL_MIX));

  private async remember(files: File[]) {
    try {
      await saveFiles(files);
      this.update({ stored: true });
    } catch {
      this.update({ stored: false, error: "Pas assez de place dans le navigateur : ces pistes seront perdues en quittant la page." });
    }
  }

  private async decode(files: File[], fresh: boolean) {
    const { tracks, mainDb, buffers, ...info } = await decodeTracks(new OfflineAudioContext(1, 1, 48000), files);
    if (!tracks.length) {
      this.update({ error: "Aucun fichier audio lisible. Choisis des fichiers WAV (décompresse d'abord le ZIP)." });
      return;
    }
    const flat = mixFor(tracks, mainDb);
    this.swap(buffers, { mix: flat, ...info }, fresh ? flat : savedMix("own", flat));
    if (fresh) await this.remember(files);
  }

  open = async (files: File[], fresh: boolean) => {
    if (!files.length) return;
    this.update({ loading: true, error: "" });
    try {
      await this.decode(files, fresh);
    } catch (e) {
      this.update({ error: e instanceof Error ? e.message : "Chargement impossible" });
    } finally {
      this.update({ loading: false });
    }
  };

  reopen = async () => {
    const files = await loadFiles().catch(() => undefined);
    if (files) await this.open(files, false);
  };

  remove = async () => {
    if (!window.confirm("Supprimer tes pistes et leurs réglages de ce navigateur ?")) return;
    this.desk.flush();
    await deleteFiles();
    forgetMix("own");
    this.update({ stored: false });
    if (this.state.own) this.useDemo();
  };

  restore() {
    if (this.restored) return;
    this.restored = true;
    void loadFiles()
      .then((files) => {
        if (!files) return;
        this.update({ stored: true });
        if (lastSource() === "own") void this.open(files, false);
      })
      .catch(() => {});
  }
}
