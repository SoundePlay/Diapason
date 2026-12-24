import type { ChannelState, Route } from "../../../audio/mixer/state";
import { Knob } from "../../../components/knob/Knob";
import { useConsole } from "../context";
import { pan } from "../format";

const ROUTE_LABEL: Record<Route, string> = { lr: "LR", g1: "Grp 1", g2: "Grp 2" };

function RouteSelect({ channel, onChange }: { channel: ChannelState; onChange: (route: Route) => void }) {
  return (
    <select className="mx-route" aria-label={`Routing ${channel.name}`} value={channel.route} onChange={(e) => onChange(e.target.value as Route)}>
      {(Object.keys(ROUTE_LABEL) as Route[]).map((r) => (
        <option key={r} value={r}>
          {ROUTE_LABEL[r]}
        </option>
      ))}
    </select>
  );
}

function DcaButtons({ channel, onChange }: { channel: ChannelState; onChange: (dcas: boolean[]) => void }) {
  const { mix } = useConsole();
  return (
    <div className="mx-dcas">
      {channel.dcas.map((on, d) => (
        <button
          key={d}
          type="button"
          className={`mx-dca${on ? " active" : ""}`}
          aria-pressed={on}
          aria-label={`${channel.name} dans ${mix.dcas[d].name}`}
          title={mix.dcas[d].name}
          onClick={() => onChange(channel.dcas.map((x, k) => (k === d ? !x : x)))}
        >
          {d + 1}
        </button>
      ))}
    </div>
  );
}

export function Routing({ index }: { index: number }) {
  const { mix, actions } = useConsole();
  const channel = mix.channels[index];
  return (
    <>
      <RouteSelect channel={channel} onChange={(route) => actions.setChannel(index, { route })} />
      <DcaButtons channel={channel} onChange={(dcas) => actions.setChannel(index, { dcas })} />
      <Knob
        label="Pan"
        value={channel.strip.pan}
        min={-1}
        max={1}
        step={0.01}
        bipolar
        defaultValue={0}
        format={pan}
        onChange={(value) => actions.setChannel(index, { strip: { ...channel.strip, pan: value } })}
      />
    </>
  );
}
