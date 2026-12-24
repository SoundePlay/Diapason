import { useConsole } from "../context";
import { BANK } from "./bank";
import { AuxColumns, FxColumns, GroupColumns } from "./BusColumns";
import { ChannelColumn } from "./ChannelColumn";
import { DcaColumn } from "./DcaColumn";
import { MainColumn } from "./MainColumn";

export function MixerBoard({ bank }: { bank: number }) {
  const { mix } = useConsole();
  return (
    <div className="mixer" role="group" aria-label="Table de mixage">
      {mix.channels.map((_, i) => Math.floor(i / BANK) === bank && <ChannelColumn key={i} index={i} />)}
      <GroupColumns />
      <FxColumns />
      <AuxColumns />
      {mix.dcas.map((_, i) => (
        <DcaColumn key={`d${i}`} index={i} />
      ))}
      <MainColumn />
    </div>
  );
}
