import { useConsole } from "../context";
import { listenName } from "../selection";

export function ListeningButton() {
  const { mix, actions } = useConsole();
  const name = listenName(mix);
  if (!name) return null;
  return (
    <button type="button" className="cs-in active" onClick={() => actions.patch({ listen: null })}>
      Tu écoutes : {name} — revenir au Main
    </button>
  );
}
