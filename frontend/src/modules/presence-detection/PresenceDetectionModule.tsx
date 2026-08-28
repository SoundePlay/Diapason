import { SampleBasedModule } from "../SampleBasedModule";

export function PresenceDetectionModule() {
  return (
    <SampleBasedModule
      moduleId="presence-detection"
      title="Détection de présence"
      multiple={false}
      buildAnswer={([optionId]) => ({ present: optionId === "yes" })}
    />
  );
}
