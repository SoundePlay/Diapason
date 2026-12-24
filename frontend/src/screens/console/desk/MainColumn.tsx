import { useConsole } from "../context";
import { MuteButton, SelButton } from "./buttons";
import { MixFader } from "./MixFader";
import { useStereoMeters } from "./useStereoMeters";

export function MainColumn() {
  const { mix, sel, phone, actions } = useConsole();
  const { main } = mix;
  const meters = useStereoMeters((m) => m.main);
  return (
    <div className={`mx-strip mx-strip--bus mx-strip--main${sel === "main" ? " mx-strip--sel" : ""}`}>
      <span className="mx-kind">Master</span>
      {!phone && <span className="mx-name">{main.name}</span>}
      <span className="mx-members" />
      <SelButton sel="main" label="Main" name={main.name} />
      <MuteButton on={main.mute} label="Main" onClick={() => actions.setMain({ mute: !main.mute })} />
      <MixFader label="Main" value={main.faderDb} onChange={(faderDb) => actions.setMain({ faderDb })} meters={meters} />
    </div>
  );
}
