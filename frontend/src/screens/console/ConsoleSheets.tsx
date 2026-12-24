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
  const { mix, sel, phone, playback, solo } = useConsole();
  const count = mix.channels.length;

  return (
    <Sheet phone={phone} open={open} onClose={onClose} title="Pistes">
      <TrackLanes
        names={mix.channels.map((c) => c.name)}
        buffers={buffers}
        duration={duration}
        shifts={shifts}
        solo={solo}
        disabled={loading}
        onPlay={(i) => void playback.toggleSolo(i, mix, sel)}
        now={playback.trackNow}
        onSeek={(i, to) => playback.seekTrack(i, to, count)}
        onSync={(i) => playback.shiftTrack(i, 0, count)}
      />
    </Sheet>
  );
}
