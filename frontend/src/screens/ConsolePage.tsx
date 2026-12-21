import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Drum, RotateCcw, Square, Waves } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";
import { renderDrumLoopBuffer } from "../audio/AudioEngine";
import {
  ChannelStrip,
  DEFAULT_STRIP,
  FADER_MIN_DB,
  stripResponseDb,
  type EqBandState,
  type StripState,
} from "../audio/ChannelStrip";
import { Knob } from "../components/Knob";

type Source = "drums" | "noise";

const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const hz = (v: number) =>
  v >= 1000
    ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} kHz`
    : `${Math.round(v)} Hz`;
const ms = (v: number) =>
  v < 0.01 ? `${(v * 1000).toFixed(1)} ms` : `${Math.round(v * 1000)} ms`;
const BAND_NAMES = ["LF", "LM", "HM", "HF"];

/** Re-renders its children every animation frame while mounted — keeps the
 * 60 fps meter updates out of the rest of the page. */
function useFrame() {
  const [, setTick] = useState(0);
  useEffect(() => {
    let id = requestAnimationFrame(function loop() {
      setTick((t) => t + 1);
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, []);
}

function LevelMeter({ label, read }: { label: string; read: () => number }) {
  useFrame();
  const held = useRef(-60);
  held.current = Math.max(read(), held.current - 0.4, -60); // ~24 dB/s fall
  const pct = ((held.current + 60) / 60) * 100;
  return (
    <div className="lvl" title={`${label} : ${held.current.toFixed(1)} dBFS`}>
      <div className="lvl-bar">
        <div
          className="lvl-fill"
          style={{ height: `${Math.min(100, pct)}%` }}
        />
        {held.current >= -0.1 && <div className="lvl-clip" />}
      </div>
      <span className="knob-label">{label}</span>
    </div>
  );
}

function GrMeter({ read }: { read: () => number }) {
  useFrame();
  const gr = Math.min(0, read());
  return (
    <div className="gr">
      <span className="knob-label">GR</span>
      <div className="gr-bar">
        <div
          className="gr-fill"
          style={{ width: `${Math.min(100, (-gr / 24) * 100)}%` }}
        />
      </div>
      <span className="knob-value-text">{gr.toFixed(1)} dB</span>
    </div>
  );
}

function EqCurve({ state }: { state: StripState }) {
  const freqs = useMemo(
    () =>
      Float32Array.from(
        { length: 200 },
        (_, i) => 20 * Math.pow(1000, i / 199),
      ),
    [],
  );
  const resp = stripResponseDb(state, freqs);
  const x = (f: number) => (Math.log(f / 20) / Math.log(1000)) * 400;
  const y = (d: number) => 60 - (Math.max(-18, Math.min(18, d)) / 18) * 56;
  const path = Array.from(
    freqs,
    (f, i) => `${i ? "L" : "M"}${x(f).toFixed(1)} ${y(resp[i]).toFixed(1)}`,
  ).join(" ");
  return (
    <svg
      className="eq-curve"
      viewBox="0 0 400 120"
      preserveAspectRatio="none"
      role="img"
      aria-label="Courbe de réponse HPF + EQ"
    >
      {[100, 1000, 10000].map((f) => (
        <line key={f} x1={x(f)} x2={x(f)} y1="0" y2="120" className="eq-grid" />
      ))}
      <line x1="0" x2="400" y1="60" y2="60" className="eq-grid" />
      <path d={path} className="eq-path" />
    </svg>
  );
}

function Section({
  title,
  on,
  onToggle,
  children,
}: {
  title: string;
  on?: boolean;
  onToggle?: () => void;
  children: ReactNode;
}) {
  return (
    <section className={`cs-section${on === false ? " cs-section--off" : ""}`}>
      <header className="cs-head">
        <h2>{title}</h2>
        {onToggle && (
          <button
            type="button"
            className={`cs-in${on ? " active" : ""}`}
            aria-pressed={on}
            onClick={onToggle}
          >
            IN
          </button>
        )}
      </header>
      <div className="cs-body">{children}</div>
    </section>
  );
}

export function ConsolePage() {
  const engine = useAudioEngine();
  const [state, setState] = useState<StripState>(DEFAULT_STRIP);
  const [source, setSource] = useState<Source | null>(null);
  const strip = useRef<ChannelStrip | null>(null);
  const buffers = useRef<Partial<Record<Source, AudioBuffer>>>({});

  useEffect(() => strip.current?.apply(state), [state]);
  useEffect(() => () => strip.current?.stop(), []);

  async function play(next: Source) {
    if (source === next) {
      strip.current?.stop();
      setSource(null);
      return;
    }
    const ctx = await engine.ensureContext();
    strip.current ??= new ChannelStrip(ctx, state);
    buffers.current[next] ??=
      next === "drums"
        ? await renderDrumLoopBuffer(100)
        : engine.getPinkNoiseBuffer();
    strip.current.play(buffers.current[next]!);
    setSource(next);
  }

  const set = <K extends keyof StripState>(key: K, value: StripState[K]) =>
    setState((s) => ({ ...s, [key]: value }));
  const setBand = (i: number, patch: Partial<EqBandState>) =>
    set("eq", {
      ...state.eq,
      bands: state.eq.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)),
    });
  const read =
    (f: (s: ChannelStrip) => number, idle = -60) =>
    () =>
      strip.current && source ? f(strip.current) : idle;
  const { hpf, gate, eq, comp, limiter } = state;

  return (
    <div className="console-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>
      <p className="exercise-crumb">Console · Tranche de voie</p>
      <h1 className="exercise-title">
        Une voie de console, comme sur une vraie table
      </h1>
      <p className="exercise-sub">
        Le signal traverse les sections de gauche à droite, dans l'ordre d'une
        SQ6 : gain, coupe-bas, gate, EQ, compresseur, limiteur, fader. Premier
        réflexe : régler le <strong>Trim</strong> pour que le meter In reste
        hors du rouge. Ensuite active une section avec <strong>IN</strong> et
        compare. Double-clic sur un bouton pour le remettre à zéro.
      </p>

      <div className="panel-row console-sources">
        <button
          type="button"
          className={`panel-btn${source === "drums" ? " active" : ""}`}
          onClick={() => void play("drums")}
        >
          {source === "drums" ? (
            <Square className="icon" size={16} />
          ) : (
            <Drum className="icon" size={16} />
          )}
          Batterie
        </button>
        <button
          type="button"
          className={`panel-btn${source === "noise" ? " active" : ""}`}
          onClick={() => void play("noise")}
        >
          {source === "noise" ? (
            <Square className="icon" size={16} />
          ) : (
            <Waves className="icon" size={16} />
          )}
          Bruit rose
        </button>
        <button
          type="button"
          className="panel-btn console-reset"
          onClick={() => setState(DEFAULT_STRIP)}
        >
          <RotateCcw className="icon" size={16} />
          Tout remettre à zéro
        </button>
      </div>

      <div className="strip">
        <Section title="Gain">
          <Knob
            label="Trim"
            value={state.trimDb}
            min={-24}
            max={24}
            step={0.5}
            bipolar
            defaultValue={0}
            format={db}
            onChange={(v) => set("trimDb", v)}
          />
          <LevelMeter label="In" read={read((s) => s.inputPeakDb)} />
        </Section>

        <Section
          title="HPF"
          on={hpf.on}
          onToggle={() => set("hpf", { ...hpf, on: !hpf.on })}
        >
          <Knob
            label="Freq"
            value={hpf.freqHz}
            min={20}
            max={1000}
            log
            step={1}
            defaultValue={80}
            format={hz}
            disabled={!hpf.on}
            onChange={(v) => set("hpf", { ...hpf, freqHz: v })}
          />
        </Section>

        <Section
          title="Gate"
          on={gate.on}
          onToggle={() => set("gate", { ...gate, on: !gate.on })}
        >
          <Knob
            label="Thresh"
            value={gate.thresholdDb}
            min={-72}
            max={0}
            step={0.5}
            defaultValue={-40}
            format={db}
            disabled={!gate.on}
            onChange={(v) => set("gate", { ...gate, thresholdDb: v })}
          />
          <Knob
            label="Attack"
            value={gate.attackSec}
            min={0.0001}
            max={0.05}
            log
            defaultValue={0.001}
            format={ms}
            disabled={!gate.on}
            onChange={(v) => set("gate", { ...gate, attackSec: v })}
          />
          <Knob
            label="Hold"
            value={gate.holdSec}
            min={0.001}
            max={1}
            log
            defaultValue={0.05}
            format={ms}
            disabled={!gate.on}
            onChange={(v) => set("gate", { ...gate, holdSec: v })}
          />
          <Knob
            label="Release"
            value={gate.releaseSec}
            min={0.005}
            max={2}
            log
            defaultValue={0.1}
            format={ms}
            disabled={!gate.on}
            onChange={(v) => set("gate", { ...gate, releaseSec: v })}
          />
          <GrMeter read={read((s) => s.gateGrDb, 0)} />
        </Section>

        <Section
          title="EQ"
          on={eq.on}
          onToggle={() => set("eq", { ...eq, on: !eq.on })}
        >
          <EqCurve state={state} />
          <div className="eq-grid-knobs">
            {eq.bands.map((b, i) => (
              <div key={i} className="eq-col">
                <span className="eq-col-name">{BAND_NAMES[i]}</span>
                <Knob
                  label="Gain"
                  value={b.gainDb}
                  min={-18}
                  max={18}
                  step={0.5}
                  bipolar
                  defaultValue={0}
                  format={db}
                  disabled={!eq.on}
                  onChange={(v) => setBand(i, { gainDb: v })}
                />
                <Knob
                  label="Freq"
                  value={b.freqHz}
                  min={20}
                  max={20000}
                  log
                  step={1}
                  defaultValue={DEFAULT_STRIP.eq.bands[i].freqHz}
                  format={hz}
                  disabled={!eq.on}
                  onChange={(v) => setBand(i, { freqHz: v })}
                />
                {b.type === "peaking" && (
                  <Knob
                    label="Q"
                    value={b.q}
                    min={0.3}
                    max={10}
                    log
                    step={0.1}
                    defaultValue={1}
                    format={(v) => v.toFixed(1)}
                    disabled={!eq.on}
                    onChange={(v) => setBand(i, { q: v })}
                  />
                )}
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Compresseur"
          on={comp.on}
          onToggle={() => set("comp", { ...comp, on: !comp.on })}
        >
          <Knob
            label="Thresh"
            value={comp.thresholdDb}
            min={-46}
            max={0}
            step={0.5}
            defaultValue={-20}
            format={db}
            disabled={!comp.on}
            onChange={(v) => set("comp", { ...comp, thresholdDb: v })}
          />
          <Knob
            label="Ratio"
            value={comp.ratio}
            min={1}
            max={20}
            log
            step={0.1}
            defaultValue={4}
            format={(v) => `${v.toFixed(1)}:1`}
            disabled={!comp.on}
            onChange={(v) => set("comp", { ...comp, ratio: v })}
          />
          <Knob
            label="Attack"
            value={comp.attackSec}
            min={0.0003}
            max={0.3}
            log
            defaultValue={0.01}
            format={ms}
            disabled={!comp.on}
            onChange={(v) => set("comp", { ...comp, attackSec: v })}
          />
          <Knob
            label="Release"
            value={comp.releaseSec}
            min={0.01}
            max={1}
            log
            defaultValue={0.15}
            format={ms}
            disabled={!comp.on}
            onChange={(v) => set("comp", { ...comp, releaseSec: v })}
          />
          <Knob
            label="Gain"
            value={comp.makeupDb}
            min={0}
            max={24}
            step={0.5}
            defaultValue={0}
            format={db}
            disabled={!comp.on}
            onChange={(v) => set("comp", { ...comp, makeupDb: v })}
          />
          <GrMeter read={read((s) => s.compGrDb, 0)} />
        </Section>

        <Section
          title="Limiteur"
          on={limiter.on}
          onToggle={() => set("limiter", { ...limiter, on: !limiter.on })}
        >
          <Knob
            label="Plafond"
            value={limiter.ceilingDb}
            min={-24}
            max={0}
            step={0.5}
            defaultValue={-1}
            format={db}
            disabled={!limiter.on}
            onChange={(v) => set("limiter", { ...limiter, ceilingDb: v })}
          />
          <GrMeter read={read((s) => s.limiterGrDb, 0)} />
        </Section>

        <Section title="Sortie">
          <div className="fader-col">
            <div className="fader-wrap">
              <input
                type="range"
                className="fader"
                aria-label="Fader"
                aria-valuetext={
                  state.faderDb <= FADER_MIN_DB ? "−∞" : db(state.faderDb)
                }
                min={FADER_MIN_DB}
                max={10}
                step={0.5}
                value={state.faderDb}
                onChange={(e) => set("faderDb", Number(e.target.value))}
                onDoubleClick={() => set("faderDb", 0)}
              />
              <LevelMeter label="Out" read={read((s) => s.outputPeakDb)} />
            </div>
            <span className="knob-value-text">
              {state.faderDb <= FADER_MIN_DB ? "−∞" : db(state.faderDb)}
            </span>
          </div>
          <Knob
            label="Pan"
            value={state.pan}
            min={-1}
            max={1}
            step={0.01}
            bipolar
            defaultValue={0}
            format={(v) =>
              Math.abs(v) < 0.005
                ? "C"
                : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`
            }
            onChange={(v) => set("pan", v)}
          />
        </Section>
      </div>
    </div>
  );
}
