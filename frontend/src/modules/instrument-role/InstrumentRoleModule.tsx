import { SampleBasedModule } from "../SampleBasedModule";

export function InstrumentRoleModule() {
  return (
    <SampleBasedModule
      moduleId="instrument-role"
      title="Rôle d'un instrument dans l'arrangement"
      multiple={false}
      buildAnswer={([optionId]) => ({ optionId })}
    />
  );
}
