import { useConsole } from "../context";
import { Help } from "../help/Help";
import { MuteButton } from "./buttons";
import { MixFader } from "./MixFader";

export function DcaColumn({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  const dca = mix.dcas[index];
  return (
    <div className="mx-strip mx-strip--bus">
      <span className="mx-kind">DCA {index + 1}</span>
      <Help topic="dca" />
      <span className="mx-name">{dca.name}</span>
      <span className="mx-members">{mix.channels.filter((c) => c.dcas[index]).map((c) => c.name).join(", ") || "—"}</span>
      <MuteButton on={dca.mute} label={dca.name} onClick={() => actions.setDca(index, { mute: !dca.mute })} />
      <MixFader label={dca.name} value={dca.faderDb} onChange={(faderDb) => actions.setDca(index, { faderDb })} />
    </div>
  );
}
