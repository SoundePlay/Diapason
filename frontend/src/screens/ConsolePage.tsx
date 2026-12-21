import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Drum, RotateCcw, Square, Waves } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";
import { renderDrumLoopBuffer } from "../audio/AudioEngine";
import {
  ChannelStrip,
  DEFAULT_STRIP,
  FADER_MIN_DB,
  GEQ_FREQS,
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
const geqLabel = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);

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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fracX = (f: number) => Math.log(f / 20) / Math.log(1000); // 20 Hz..20 kHz -> 0..1
const fracY = (d: number) => 0.5 - clamp(d, -18, 18) / 18 * (56 / 120); // ±18 dB, 4 px margin

/** The EQ as a touchscreen would show it: drag a point left/right for
 * frequency, up/down for gain (HPF: frequency only). Edits the same state
 * as the knobs, so both stay in sync. Double-click resets a point. */
function EqGraph({
  state,
  onBand,
  onHpf,
}: {
  state: StripState;
  onBand: (i: number, patch: Partial<EqBandState>) => void;
  onHpf: (freqHz: number) => void;
}) {
  const freqs = useMemo(() => Float32Array.from({ length: 200 }, (_, i) => 20 * Math.pow(1000, i / 199)), []);
  const resp = stripResponseDb(state, freqs);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<number | "hpf" | null>(null);
  const path = Array.from(freqs, (f, i) => `${i ? "L" : "M"}${(fracX(f) * 400).toFixed(1)} ${(fracY(resp[i]) * 120).toFixed(1)}`).join(" ");

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (drag.current === null || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    const freqHz = Math.round(20 * Math.pow(1000, px));
    if (drag.current === "hpf") return onHpf(Math.min(freqHz, 1000));
    const gainDb = clamp(Math.round(((0.5 - py) / (56 / 120)) * 18 * 2) / 2, -18, 18);
    onBand(drag.current, { freqHz, gainDb });
  }

  const nodes = [
    { key: "hpf" as const, label: "HPF", f: state.hpf.freqHz, d: -3, on: state.hpf.on, reset: () => onHpf(80) },
    ...state.eq.bands.map((b, i) => ({
      key: i,
      label: BAND_NAMES[i],
      f: b.freqHz,
      d: b.gainDb,
      on: state.eq.on,
      reset: () => onBand(i, { gainDb: 0, freqHz: DEFAULT_STRIP.eq.bands[i].freqHz }),
    })),
  ];

  return (
    <div className="eq-graph" ref={wrap}>
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" role="img" aria-label="Courbe de réponse HPF + EQ">
        {[100, 1000, 10000].map((f) => (
          <line key={f} x1={fracX(f) * 400} x2={fracX(f) * 400} y1="0" y2="120" className="eq-grid" />
        ))}
        {[12, -12].map((d) => (
          <line key={d} x1="0" x2="400" y1={fracY(d) * 120} y2={fracY(d) * 120} className="eq-grid eq-grid--minor" />
        ))}
        <line x1="0" x2="400" y1="60" y2="60" className="eq-grid" />
        <path d={path} className="eq-path" />
      </svg>
      {[["100", 100], ["1k", 1000], ["10k", 10000]].map(([t, f]) => (
        <span key={t} className="eq-tick" style={{ left: `${fracX(f as number) * 100}%` }}>{t}</span>
      ))}
      {[["+12", 12], ["−12", -12]].map(([t, d]) => (
        <span key={t} className="eq-tick eq-tick--db" style={{ top: `${fracY(d as number) * 100}%` }}>{t}</span>
      ))}
      {nodes.map((n) => (
        <div
          key={n.key}
          aria-hidden="true"
          title={n.label}
          className={`eq-node${n.key === "hpf" ? " eq-node--hpf" : ""}${n.on ? "" : " eq-node--off"}`}
          style={{ left: `${fracX(n.f) * 100}%`, top: `${fracY(n.d) * 100}%` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = n.key;
          }}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onDoubleClick={n.reset}
        >
          {n.key === "hpf" ? "H" : (n.key as number) + 1}
        </div>
      ))}
    </div>
  );
}

function Section({
  title,
  on,
  onToggle,
  wide,
  children,
}: {
  title: string;
  on?: boolean;
  onToggle?: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`cs-section${on === false ? " cs-section--off" : ""}${wide ? " cs-section--wide" : ""}`}>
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
    setState((s) => ({
      ...s,
      eq: { ...s.eq, bands: s.eq.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) },
    }));
  const setGeq = (i: number, gainDb: number) =>
    setState((s) => ({ ...s, geq: { ...s.geq, gainsDb: s.geq.gainsDb.map((g, j) => (j === i ? gainDb : g)) } }));
  const read =
    (f: (s: ChannelStrip) => number, idle = -60) =>
    () =>
      strip.current && source ? f(strip.current) : idle;
  const { hpf, gate, eq, comp, geq, limiter } = state;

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
          <EqGraph
            state={state}
            onBand={setBand}
            onHpf={(freqHz) => setState((s) => ({ ...s, hpf: { ...s.hpf, freqHz } }))}
          />
          <p className="eq-hint">
            Glisse les points sur la courbe (gauche/droite : fréquence, haut/bas : gain) ou tourne les boutons — c'est
            le même réglage. Double-clic sur un point pour le remettre à zéro.
          </p>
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

        <Section title="GEQ 31 bandes" wide on={geq.on} onToggle={() => set("geq", { ...geq, on: !geq.on })}>
          <div className="geq">
            {GEQ_FREQS.map((f, i) => (
              <label key={f} className="geq-band" title={`${geqLabel(f)} Hz : ${db(geq.gainsDb[i])}`}>
                <input
                  type="range"
                  className="geq-fader"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={geq.gainsDb[i]}
                  disabled={!geq.on}
                  aria-label={`GEQ ${geqLabel(f)} Hz`}
                  aria-valuetext={db(geq.gainsDb[i])}
                  onChange={(e) => setGeq(i, Number(e.target.value))}
                  onDoubleClick={() => setGeq(i, 0)}
                />
                <span className="geq-freq">{geqLabel(f)}</span>
              </label>
            ))}
          </div>
          <div className="geq-foot">
            <span className="eq-hint">±12 dB par bande, tiers d'octave. Double-clic sur un fader pour le remettre à 0.</span>
            <button
              type="button"
              className="cs-in"
              disabled={!geq.on}
              onClick={() => set("geq", { ...geq, gainsDb: GEQ_FREQS.map(() => 0) })}
            >
              Flat
            </button>
          </div>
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
