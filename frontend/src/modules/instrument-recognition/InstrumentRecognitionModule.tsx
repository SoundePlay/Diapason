import { SampleBasedModule } from "../SampleBasedModule";

export function InstrumentRecognitionModule() {
  return (
    <SampleBasedModule
      moduleId="instrument-recognition"
      title="Reconnaissance d'instruments dans un mix"
      multiple={true}
      buildAnswer={(optionIds) => ({ optionIds })}
    />
  );
}
