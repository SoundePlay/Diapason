import { Sheet } from "../../components/Sheet";
import { useConsole } from "./context";
import { TrackLanes } from "./transport/TrackLanes";

interface LanesProps {
  open: boolean;
  onClose: () => void;
  buffers: AudioBuffer[] | null;
  duration: number;
  shifts: number[];
}

export function LanesSheet({ open, onClose, buffers, duration, shifts }: LanesProps) {
  const { mix, phone, playback } = useConsole();
  const count = mix.channels.length;
  return (
    <Sheet phone={phone} open={open} onClose={onClose} title="Pistes">
      <TrackLanes
        names={mix.channels.map((c) => c.name)}
        buffers={buffers}
        duration={duration}
        shifts={shifts}
        now={playback.trackNow}
        onSeek={(i, to) => playback.shiftTrack(i, playback.within(to) - playback.now(), count)}
        onSync={(i) => playback.shiftTrack(i, 0, count)}
      />
    </Sheet>
  );
}
