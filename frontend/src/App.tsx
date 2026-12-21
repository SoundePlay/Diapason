import { CreditsPage } from "./screens/CreditsPage";
import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { listModules } from "./api/client";
import type { ModuleInfo } from "./api/types";
import { Layout } from "./components/Layout";
import { HomePage } from "./screens/HomePage";
import { ChoirTessituraModule } from "./modules/choir-tessitura/ChoirTessituraModule";
import { InstrumentRecognitionModule } from "./modules/instrument-recognition/InstrumentRecognitionModule";
import { InstrumentRoleModule } from "./modules/instrument-role/InstrumentRoleModule";
import { PresenceDetectionModule } from "./modules/presence-detection/PresenceDetectionModule";
import { FrequencyIdModule } from "./modules/frequency-id/FrequencyIdModule";
import { DrumEqMatchModule } from "./modules/drum-eq/DrumEqMatchModule";
import { CompressionMatchModule } from "./modules/compression/CompressionMatchModule";
import { GateMatchModule } from "./modules/gate/GateMatchModule";
import { EffectIdModule } from "./modules/effect-id/EffectIdModule";
import { ConsolePage } from "./screens/ConsolePage";

export function App() {
  const [modules, setModules] = useState<ModuleInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listModules()
      .then(setModules)
      .catch((e) => setError(e instanceof Error ? e.message : "Erreur inconnue"));
  }, []);

  if (error) {
    return <p className="error">Impossible de charger les modules : {error}</p>;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage modules={modules} />} />
        <Route path="choir-tessitura" element={<ChoirTessituraModule />} />
        <Route path="instrument-recognition" element={<InstrumentRecognitionModule />} />
        <Route path="instrument-role" element={<InstrumentRoleModule />} />
        <Route path="presence-detection" element={<PresenceDetectionModule />} />
        <Route path="frequency-id" element={<FrequencyIdModule />} />
        <Route path="drum-eq-match" element={<DrumEqMatchModule />} />
        <Route path="compression-match" element={<CompressionMatchModule />} />
        <Route path="gate-match" element={<GateMatchModule />} />
        <Route path="effect-id" element={<EffectIdModule />} />
        <Route path="console" element={<ConsolePage />} />
        <Route path="credits" element={<CreditsPage />} />
      </Route>
    </Routes>
  );
}
