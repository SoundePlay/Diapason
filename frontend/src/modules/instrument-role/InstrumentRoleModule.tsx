import { SampleBasedModule } from "../SampleBasedModule";

export function InstrumentRoleModule() {
  return (
    <SampleBasedModule
      moduleId="instrument-role"
      crumb="Module 3 · Rôle dans l'arrangement"
      multiple={false}
      buildAnswer={([optionId]) => ({ optionId })}
    />
  );
}
