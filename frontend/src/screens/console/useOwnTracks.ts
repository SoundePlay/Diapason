import { useEffect, useState } from "react";
import { NO_OWN_TRACKS, OwnTracks, type Desk } from "./OwnTracks";

export function useOwnTracks(desk: Desk) {
  const [state, setState] = useState(NO_OWN_TRACKS);
  const [tracks] = useState(() => new OwnTracks(desk, setState));
  useEffect(() => tracks.restore(), [tracks]);
  return { tracks, ...state };
}
