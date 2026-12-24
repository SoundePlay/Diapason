import { FADER_MIN_DB } from "../../../audio/strip/state";
import { useConsole } from "../context";
import { BusColumn } from "./BusColumn";

export function GroupColumns() {
  const { mix, actions } = useConsole();
  return mix.groups.map((group, i) => (
    <BusColumn
      key={`g${i}`}
      id={`g${i}`}
      kind={`Grp ${i + 1}`}
      help="group"
      bus={group}
      members={(c) => mix.channels[c].route === `g${i + 1}`}
      meterBus={(m) => m.groups[i]}
      onChange={(patch) => actions.setGroup(i, patch)}
    />
  ));
}

export function FxColumns() {
  const { mix, actions } = useConsole();
  return mix.fx.map((fx, i) => (
    <BusColumn
      key={`fx${i}`}
      id={`fx${i}`}
      kind={`FX ${i + 1}`}
      bus={fx}
      members={(c) => mix.channels[c].sends[i] > FADER_MIN_DB}
      faderLabel={`retour ${fx.name}`}
      meterBus={(m) => m.fxReturns[i]}
      onChange={(patch) => actions.setFx(i, patch)}
    />
  ));
}

export function AuxColumns() {
  const { mix, actions } = useConsole();
  return mix.aux.map((aux, i) => (
    <BusColumn
      key={`a${i}`}
      id={`a${i}`}
      kind={`Aux ${i + 1}`}
      help="aux"
      bus={aux}
      members={(c) => mix.channels[c].aux[i] > FADER_MIN_DB}
      meterBus={(m) => m.auxes[i]}
      onChange={(patch) => actions.setAux(i, patch)}
    >
      <button type="button" className="mx-btn" aria-label={`${aux.name} : avant ou après fader`} onClick={() => actions.setAux(i, { post: !aux.post })}>
        {aux.post ? "Post" : "Pre"}
      </button>
    </BusColumn>
  ));
}
