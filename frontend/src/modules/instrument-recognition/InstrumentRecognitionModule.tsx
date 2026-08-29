import { SampleBasedModule } from "../SampleBasedModule";

export function InstrumentRecognitionModule() {
  return (
    <SampleBasedModule
      moduleId="instrument-recognition"
      crumb="Module 2 · Instruments dans le mix"
      multiple={true}
      buildAnswer={(optionIds) => ({ optionIds })}
    />
  );
}
