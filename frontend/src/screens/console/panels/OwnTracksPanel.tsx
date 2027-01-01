import { useState, type ChangeEvent, type ReactNode } from "react";
import { ConfirmModal } from "../../../components/Modal";
import type { OwnSession, OwnState, OwnTracks } from "../OwnTracks";
import { Library } from "./Library";

function OpenButton({ loading, onOpen }: { loading: boolean; onOpen: (files: File[]) => void }) {
  function choose(e: ChangeEvent<HTMLInputElement>) {
    onOpen([...(e.target.files ?? [])]);
    e.target.value = "";
  }
  return (
    <label className="btn-secondary">
      {loading ? "Chargement…" : "Ouvrir mes pistes (WAV)"}
      <input type="file" multiple accept="audio/*,.wav" disabled={loading} onChange={choose} />
    </label>
  );
}

function RemoveButton({ disabled, onRemove }: { disabled: boolean; onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="btn-secondary" disabled={disabled} onClick={() => setAsking(true)}>
        Supprimer mes pistes
      </button>
      <ConfirmModal open={asking} title="Supprimer mes pistes ?" confirmLabel="Supprimer" onClose={() => setAsking(false)} onConfirm={onRemove}>
        Tes pistes et leurs réglages seront effacés de ce navigateur. Les fichiers sur ton appareil ne sont pas touchés.
      </ConfirmModal>
    </>
  );
}

function SessionInfo({ own }: { own: OwnSession | null }) {
  if (!own) {
    return (
      <a className="own-info" href="https://cambridge-mt.com/ms3/mtk/" target="_blank" rel="noreferrer">
        Télécharger un multipiste
      </a>
    );
  }
  return (
    <span className="own-info">
      {own.song && `${own.song} · `}
      {own.mix.channels.length} piste{own.mix.channels.length > 1 ? "s" : ""} · {own.seconds} s{own.cut ? " (coupé)" : ""}
      {own.mix.main.faderDb < 0 && ` · Main ${own.mix.main.faderDb} dB`}
      {own.skipped.length > 0 && ` · ignorés : ${own.skipped.join(", ")}`}
    </span>
  );
}

export function OwnTracksPanel({ tracks, own, loading, error, stored, children }: OwnState & { tracks: OwnTracks; children?: ReactNode }) {
  return (
    <section className="own-tracks" aria-label="Tes multipistes">
      <Library disabled={loading} onOpen={(song, excerpt) => void tracks.openSong(song, excerpt)} />
      <OpenButton loading={loading} onOpen={(files) => void tracks.open(files, true)} />
      {own && (
        <button type="button" className="btn-secondary" onClick={tracks.useDemo}>
          Pistes de démo
        </button>
      )}
      {(!own || own.song) && stored && (
        <button type="button" className="btn-secondary" disabled={loading} onClick={() => void tracks.reopen()}>
          Mes pistes
        </button>
      )}
      {stored && <RemoveButton disabled={loading} onRemove={() => void tracks.remove()} />}
      {children}
      <SessionInfo own={own} />
      {error && <p className="error">{error}</p>}
    </section>
  );
}
