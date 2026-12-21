import { SampleBasedModule } from "../SampleBasedModule";

export function InstrumentRecognitionModule() {
  return (
    <SampleBasedModule
      moduleId="instrument-recognition"
      crumb="Module 2 · Reconnaissance d'instruments"
      multiple={false}
      buildAnswer={(optionIds) => ({ optionIds })} // F1 grading, one right answer
    />
  );
}
