import { isMuted } from "../../../audio/mixer/state";
import { useConsole } from "../context";
import { MuteButton, PaflButton, SelButton, ToggleButton } from "./buttons";
import { MixFader } from "./MixFader";
import { Routing } from "./Routing";

export function ChannelColumn({ index }: { index: number }) {
  const { mix, sel, phone, actions, playback } = useConsole();
  const channel = mix.channels[index];
  const { name, solo, strip } = channel;
  return (
    <div className={`mx-strip${sel === index ? " mx-strip--sel" : ""}`}>
      {!phone && <span className="mx-name" title={name}>{name}</span>}
      <SelButton sel={index} label={name} name={name} />
      {!phone && <Routing index={index} />}
      <div className="mx-pair">
        <MuteButton on={isMuted(mix, index)} label={name} onClick={() => actions.setChannel(index, { mute: !channel.mute })} />
        <ToggleButton on={solo} className="mx-btn mx-solo" label={`Solo ${name}`} onClick={() => actions.setChannel(index, { solo: !solo })}>
          Solo
        </ToggleButton>
      </div>
      {!phone && <PaflButton target={index} name={name} />}
      <MixFader
        label={name}
        value={strip.faderDb}
        onChange={(faderDb) => actions.setChannel(index, { strip: { ...strip, faderDb } })}
        meters={[{ label: "Out", read: playback.meter((m) => m.strips[index].outputPeakDb) }]}
      />
    </div>
  );
}
