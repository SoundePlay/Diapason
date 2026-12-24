import { Sheet } from "../../components/Sheet";
import { useConsole } from "./context";
import { TrackLanes } from "./transport/TrackLanes";

interface LanesProps {
  open: boolean;
  onClose: () => void;
  buffers: AudioBuffer[] | null;
  duration: number;
  shifts: number[];
  loading: boolean;
}

export function LanesSheet({ open, onClose, buffers, duration, shifts, loading }: LanesProps) {
  const { mix, actions, sel, phone, playback, playing } = useConsole();
  const count = mix.channels.length;
  const heard = playing && typeof mix.listen === "number" ? mix.listen : null;

  function playTrack(i: number) {
    const listen = heard === i ? null : i;
    actions.patch({ listen });
    if (listen === null || !playing) void playback.toggle({ ...mix, listen }, sel);
  }

  return (
    <Sheet phone={phone} open={open} onClose={onClose} title="Pistes">
      <TrackLanes
        names={mix.channels.map((c) => c.name)}
        buffers={buffers}
        duration={duration}
        shifts={shifts}
        heard={heard}
        disabled={loading}
        onPlay={playTrack}
        now={playback.trackNow}
        onSeek={(i, to) => playback.shiftTrack(i, playback.within(to) - playback.now(), count)}
        onSync={(i) => playback.shiftTrack(i, 0, count)}
      />
    </Sheet>
  );
}
