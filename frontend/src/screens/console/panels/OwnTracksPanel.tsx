import type { ChangeEvent } from "react";
import type { OwnSession, OwnState, OwnTracks } from "../OwnTracks";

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
      {own.mix.channels.length} pistes · {own.seconds} s{own.cut ? " (coupé)" : ""}
      {own.mix.main.faderDb < 0 && ` · Main ${own.mix.main.faderDb} dB`}
      {own.skipped.length > 0 && ` · ignorés : ${own.skipped.join(", ")}`}
    </span>
  );
}

export function OwnTracksPanel({ tracks, own, loading, error, stored }: OwnState & { tracks: OwnTracks }) {
  return (
    <section className="own-tracks" aria-label="Tes multipistes">
      <OpenButton loading={loading} onOpen={(files) => void tracks.open(files, true)} />
      {own && (
        <button type="button" className="btn-secondary" onClick={tracks.useDemo}>
          Pistes de démo
        </button>
      )}
      {!own && stored && (
        <button type="button" className="btn-secondary" disabled={loading} onClick={() => void tracks.reopen()}>
          Mes pistes
        </button>
      )}
      {stored && (
        <button type="button" className="btn-secondary" disabled={loading} onClick={() => void tracks.remove()}>
          Supprimer mes pistes
        </button>
      )}
      <SessionInfo own={own} />
      {error && <p className="error">{error}</p>}
    </section>
  );
}
