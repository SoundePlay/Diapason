import { useState } from "react";
import { addSoundfont, removeSoundfont, type StudioFont } from "../../../api/studio";
import { AddedList } from "../../../components/AddedList";
import { FilePick } from "../../../components/FilePick";

export function SoundBanks({ fonts, onFonts }: { fonts: StudioFont[]; onFonts: (fonts: StudioFont[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const change = async (work: () => Promise<StudioFont[]>, doing: string) => {
    setBusy(true);
    setStatus(doing);
    try {
      onFonts(await work());
      setStatus("");
    } catch (error) {
      setStatus((error as Error).message);
    }
    setBusy(false);
  };
  return (
    <section className="share">
      <h3>Mes banques de sons</h3>
      <p className="exercise-sub">Des fichiers SoundFont (.sf2 ou .sf3). Leurs sons s'ajoutent aux menus « Son » et « Kit ». Vérifie la licence d'une banque avant de publier un morceau.</p>
      <AddedList
        label="Banques ajoutées"
        names={fonts.filter((f) => f.added).map((f) => f.name)}
        warning="Le fichier est supprimé du dossier de Diapason. Les pistes qui l'utilisent reprennent un son d'origine."
        disabled={busy}
        onRemove={(name) => void change(() => removeSoundfont(name), "Suppression…")}
      />
      <FilePick label="Ajouter une banque de sons" accept=".sf2,.sf3" disabled={busy} onPick={(file) => void change(() => addSoundfont(file), "Ajout en cours…")} />
      <p role="status">{status}</p>
    </section>
  );
}
