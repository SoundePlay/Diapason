import { ChevronRight, Folder } from "lucide-react";
import { useState } from "react";
import { isWav, loadCatalogue, openFolder, readWav, wavSeconds, type Excerpt, type Song } from "../../../api/library";
import { trackName } from "../../../audio/userTracks";
import { Modal } from "../../../components/Modal";

const LENGTHS = [1, 2, 4];

type Probe = { path: string; seconds: number; byteRate: number };

interface ExcerptFieldsProps {
  probe: Probe;
  tracks: number;
  excerpt: Excerpt;
  onChange: (excerpt: Excerpt) => void;
}

function ExcerptFields({ probe, tracks, excerpt, onChange }: ExcerptFieldsProps) {
  const megabytes = Math.round((Math.max(0, Math.min(excerpt.seconds, probe.seconds - excerpt.start)) * probe.byteRate * tracks) / 1e6);
  return (
    <div className="library-excerpt">
      {probe.seconds > 60 && (
        <>
          <p>Ce morceau dure {Math.round(probe.seconds / 60)} min : la console en charge un extrait, joué en boucle.</p>
          <label>
            À partir de la minute
            <input
              type="number"
              min={0}
              max={Math.floor((probe.seconds - 1) / 60)}
              value={excerpt.start / 60}
              onChange={(e) => onChange({ ...excerpt, start: 60 * Math.max(0, Math.min(Math.floor((probe.seconds - 1) / 60), Math.floor(Number(e.target.value) || 0))) })}
            />
          </label>
          <label>
            Durée
            <select className="mx-route" value={excerpt.seconds} onChange={(e) => onChange({ ...excerpt, seconds: Number(e.target.value) })}>
              {LENGTHS.map((minutes) => (
                <option key={minutes} value={60 * minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <p>Environ {megabytes} Mo à télécharger.</p>
    </div>
  );
}

export function Library({ disabled, onOpen }: { disabled: boolean; onOpen: (song: Song, excerpt: Excerpt) => void }) {
  const [open, setOpen] = useState(false);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [path, setPath] = useState("");
  const [error, setError] = useState("");
  const [probe, setProbe] = useState<Probe | null>(null);
  const [excerpt, setExcerpt] = useState<Excerpt>({ start: 0, seconds: 60 });
  const { folders, song } = openFolder(songs ?? [], path);
  const parts = path ? path.split("/") : [];

  function browse() {
    setOpen(true);
    setSongs(null);
    setError("");
    setPath("");
    setProbe(null);
    setExcerpt({ start: 0, seconds: 60 });
    loadCatalogue().then(setSongs, (e: Error) => setError(e.message));
  }

  function go(next: string) {
    setPath(next);
    setExcerpt((e) => ({ ...e, start: 0 }));
    const inside = openFolder(songs ?? [], next).song;
    if (!inside?.tracks.every(isWav)) return;
    readWav(inside.tracks[0]).then(
      (wav) => wav && setProbe({ path: next, seconds: wavSeconds(wav), byteRate: wav.byteRate }),
      () => {},
    );
  }

  function mix(chosen: Song) {
    setOpen(false);
    onOpen(chosen, excerpt);
  }

  return (
    <>
      <button type="button" className="btn-secondary" disabled={disabled} onClick={browse}>
        Bibliothèque
      </button>
      <Modal open={open} title="Bibliothèque" onClose={() => setOpen(false)}>
        {error ? <p role="alert">Bibliothèque indisponible : {error}</p> : !songs ? <p>Chargement…</p> : !songs.length && <p>Aucun dossier avec de l'audio.</p>}
        {path && (
          <nav className="library-path" aria-label="Dossier ouvert">
            <button type="button" onClick={() => go("")}>
              Bibliothèque
            </button>
            {parts.map((part, i) => (
              <span key={i}>
                <ChevronRight className="icon" size={13} aria-hidden />
                <button type="button" onClick={() => go(parts.slice(0, i + 1).join("/"))}>
                  {part}
                </button>
              </span>
            ))}
          </nav>
        )}
        {folders.length > 0 && (
          <ul className="library-list" aria-label="Dossiers">
            {folders.map((folder) => (
              <li key={folder}>
                <button type="button" className="btn-secondary" onClick={() => go(path ? `${path}/${folder}` : folder)}>
                  <Folder className="icon" size={16} aria-hidden />
                  {folder}
                </button>
              </li>
            ))}
          </ul>
        )}
        {song && (
          <ul className="library-list" aria-label="Pistes">
            {song.tracks.map((track) => (
              <li key={track}>{trackName(track.slice(track.lastIndexOf("/") + 1))}</li>
            ))}
          </ul>
        )}
        {song && probe?.path === path && <ExcerptFields probe={probe} tracks={song.tracks.length} excerpt={excerpt} onChange={setExcerpt} />}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
            Fermer
          </button>
          {song && (
            <button type="button" className="btn-primary" onClick={() => mix(song)}>
              Mixer ce dossier ({song.tracks.length} piste{song.tracks.length > 1 ? "s" : ""})
            </button>
          )}
        </div>
      </Modal>
    </>
  );
}
