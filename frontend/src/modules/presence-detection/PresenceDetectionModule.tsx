import { SampleBasedModule } from "../SampleBasedModule";

export function PresenceDetectionModule() {
  return (
    <SampleBasedModule
      moduleId="presence-detection"
      crumb="Module 4 · Détection de présence"
      multiple={false}
      buildAnswer={([optionId]) => ({ present: optionId === "yes" })}
    />
  );
}
