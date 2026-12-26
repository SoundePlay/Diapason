import { ChevronRight, Folder } from "lucide-react";
import { useState } from "react";
import { loadCatalogue, openFolder, type Song } from "../../../api/library";
import { trackName } from "../../../audio/userTracks";
import { Modal } from "../../../components/Modal";

export function Library({ disabled, onOpen }: { disabled: boolean; onOpen: (song: Song) => void }) {
  const [open, setOpen] = useState(false);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [path, setPath] = useState("");
  const [error, setError] = useState("");
  const { folders, song } = openFolder(songs ?? [], path);
  const parts = path ? path.split("/") : [];

  function browse() {
    setOpen(true);
    setSongs(null);
    setError("");
    setPath("");
    loadCatalogue().then(setSongs, (e: Error) => setError(e.message));
  }

  function mix(chosen: Song) {
    setOpen(false);
    onOpen(chosen);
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
            <button type="button" onClick={() => setPath("")}>
              Bibliothèque
            </button>
            {parts.map((part, i) => (
              <span key={i}>
                <ChevronRight className="icon" size={13} aria-hidden />
                <button type="button" onClick={() => setPath(parts.slice(0, i + 1).join("/"))}>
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
                <button type="button" className="btn-secondary" onClick={() => setPath(path ? `${path}/${folder}` : folder)}>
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
