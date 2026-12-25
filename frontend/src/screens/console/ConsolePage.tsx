import { Sheet } from "../../components/Sheet";
import { ConsoleIntro } from "./ConsoleIntro";
import { LanesSheet } from "./ConsoleSheets";
import { ConsoleContext } from "./context";
import { DeskTools } from "./desk/DeskTools";
import { ListeningButton } from "./desk/ListeningButton";
import { MixerBoard } from "./desk/MixerBoard";
import { ChallengePanel } from "./panels/ChallengePanel";
import { OwnTracksPanel } from "./panels/OwnTracksPanel";
import { durationOf } from "./Playback";
import { nameOf } from "./selection";
import { FinalizeButton } from "./finalize/FinalizeButton";
import { ShareButton } from "./share/ShareButton";
import { Transport } from "./transport/Transport";
import { useConsoleState, type SheetName } from "./useConsoleState";
import { VoicePanel } from "./voice/VoicePanel";

const NO_BUFFERS: AudioBuffer[] = [];

function SheetButtons({ onOpen }: { onOpen: (sheet: SheetName) => void }) {
  return (
    <>
      <button type="button" className="cs-in transport-open" onClick={() => onOpen("lanes")}>
        Pistes
      </button>
      <button type="button" className="cs-in transport-open" onClick={() => onOpen("table")}>
        Table
      </button>
    </>
  );
}

export function ConsolePage() {
  const desk = useConsoleState();
  const { value, transport, ownTracks, sheet, setSheet } = desk;
  const { mix, sel, phone, playback, own } = value;
  const duration = durationOf(transport.buffers);
  const sheetFor = { phone, onClose: () => setSheet(null) };

  return (
    <ConsoleContext.Provider value={value}>
      <div className="console-page">
        <ConsoleIntro />
        <OwnTracksPanel {...ownTracks}>
          <ShareButton buffers={transport.buffers} shifts={transport.shifts} disabled={ownTracks.loading} />
          <FinalizeButton buffers={transport.buffers} shifts={transport.shifts} disabled={ownTracks.loading} onOpen={playback.halt} />
        </OwnTracksPanel>
        {!own && <ChallengePanel controls={desk.challenge} mix={mix} />}
        <Transport
          buffers={transport.buffers ?? NO_BUFFERS}
          duration={duration}
          now={playback.now}
          onSeek={playback.seek}
          playing={transport.playing}
          loading={ownTracks.loading}
          onToggle={() => void playback.toggle(mix, sel)}
        >
          {phone && <SheetButtons onOpen={setSheet} />}
        </Transport>

        {phone && <ListeningButton />}
        <Sheet {...sheetFor} open={sheet === "table"} title="Table">
          <DeskTools scenes={desk.scenes} bank={desk.bank} onBank={desk.setBank} onReset={desk.reset} />
        </Sheet>
        <MixerBoard bank={desk.bank} />

        <Sheet {...sheetFor} open={sheet === "voice"} title={nameOf(mix, sel)}>
          <VoicePanel {...desk.voice} />
        </Sheet>
        <LanesSheet {...sheetFor} open={sheet === "lanes"} buffers={transport.buffers} duration={duration} shifts={transport.shifts} loading={ownTracks.loading} />
      </div>
    </ConsoleContext.Provider>
  );
}
