import { useEffect, useState } from "react";
import { addSkill, listSkills, removeSkill } from "../../../api/chat";
import { AddedList } from "../../../components/AddedList";
import { FilePick } from "../../../components/FilePick";

export function Skills({ disabled, onChange }: { disabled: boolean; onChange: () => void }) {
  const [names, setNames] = useState<string[]>([]);
  const [error, setError] = useState("");
  const fail = (failure: Error) => setError(failure.message);
  useEffect(() => {
    listSkills().then(setNames, fail);
  }, []);
  const change = (work: Promise<string[]>) =>
    void work.then((next) => {
      setNames(next);
      setError("");
      onChange();
    }, fail);
  return (
    <details>
      <summary>Mes skills ({names.length})</summary>
      <p className="exercise-sub">Un skill est un fichier .md d'instructions que l'IA suit, par exemple sur un style de musique. Ajoute seulement ceux dont tu connais la source. En ajouter ou en retirer un efface la conversation.</p>
      <AddedList label="Skills ajoutés" names={names} warning="L'IA ne suivra plus ces instructions." disabled={disabled} onRemove={(name) => change(removeSkill(name))} />
      <FilePick label="Ajouter un skill" accept=".md" disabled={disabled} onPick={(file) => change(addSkill(file))} />
      <p role="status">{error}</p>
    </details>
  );
}
