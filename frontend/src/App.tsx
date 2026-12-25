import { Route, Routes } from "react-router-dom";
import { MODULES } from "./api/client";
import { Layout } from "./components/layout/Layout";
import { ChoirTessituraModule } from "./modules/choir-tessitura/ChoirTessituraModule";
import { CompressionMatchModule } from "./modules/compression/CompressionMatchModule";
import { DrumEqMatchModule } from "./modules/drum-eq/DrumEqMatchModule";
import { EffectIdModule } from "./modules/effect-id/EffectIdModule";
import { FrequencyIdModule } from "./modules/frequency-id/FrequencyIdModule";
import { GateMatchModule } from "./modules/gate/GateMatchModule";
import { InstrumentRecognitionModule } from "./modules/instrument-recognition/InstrumentRecognitionModule";
import { InstrumentRoleModule } from "./modules/instrument-role/InstrumentRoleModule";
import { PresenceDetectionModule } from "./modules/presence-detection/PresenceDetectionModule";
import { ComposePage } from "./screens/compose/ComposePage";
import { ConsolePage } from "./screens/console/ConsolePage";
import { CreditsPage } from "./screens/CreditsPage";
import { HomePage } from "./screens/home/HomePage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage modules={MODULES} />} />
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
        <Route path="composer" element={<ComposePage />} />
        <Route path="credits" element={<CreditsPage />} />
      </Route>
    </Routes>
  );
}
