import { SampleBasedModule } from "../SampleBasedModule";

export function ChoirTessituraModule() {
  return (
    <SampleBasedModule
      moduleId="choir-tessitura"
      title="Tessiture dans une chorale"
      multiple={false}
      buildAnswer={([optionId]) => ({ optionId })}
    />
  );
}
