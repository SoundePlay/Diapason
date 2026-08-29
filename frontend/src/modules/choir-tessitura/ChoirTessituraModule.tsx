import { SampleBasedModule } from "../SampleBasedModule";

export function ChoirTessituraModule() {
  return (
    <SampleBasedModule
      moduleId="choir-tessitura"
      crumb="Module 1 · Tessiture chorale"
      multiple={false}
      buildAnswer={([optionId]) => ({ optionId })}
    />
  );
}
