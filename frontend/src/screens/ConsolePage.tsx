import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Lightbulb, Pause, Play, RotateCcw, X } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";
import {
  isMuted,
  type Listen,
  Mixer,
  type AuxState,
  type BusState,
  type ChannelState,
  type FxState,
  type MixState,
  type Route,
} from "../audio/Mixer";
import { getScenes, MODULES, sameTracks, saveScene, tapTempoMs, type ModuleKey } from "./consoleModules";
import { renderTracks, TRACK_BPM, TRACK_SECONDS } from "../audio/tracks";
import { FX_TYPES, type FxParams, type FxType } from "../audio/Fx";
import { CHALLENGES, INITIAL_MIX, mixFor, type Sel } from "./consoleChallenges";
import { decodeTracks } from "../audio/userTracks";
import { Help, type HelpTopic } from "./consoleHelp";
import { getDoneChallenges, recordChallenge } from "../state/sessionScore";
import {
  BUS_ATTACKS,
  BUS_RATIOS,
  BUS_RELEASES,
  type ChannelStrip,
  COMP_MODELS,
  compCurveDb,
  compModel,
  type CompModel,
  type CompState,
  type DynBandState,
  DEFAULT_STRIP,
  FADER_MIN_DB,
  GEQ_FREQS,
  stripResponseDb,
  type EqBandState,
  type StripState,
} from "../audio/ChannelStrip";
import { Knob } from "../components/Knob";
import { deleteFiles, forgetMix, lastSource, loadFiles, revive, saveFiles, savedMix, saveMix, saveSource } from "./consoleStore";
import { Transport } from "./Transport";
import { useFrame, useTick } from "./useTick";

const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const hz = (v: number) =>
  v >= 1000
    ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} kHz`
    : `${Math.round(v)} Hz`;
const ms = (v: number) =>
  v < 0.01 ? `${(v * 1000).toFixed(1)} ms` : `${Math.round(v * 1000)} ms`;
const BAND_NAMES = ["LF", "LM", "HM", "HF"];
const geqLabel = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);

const onScreen = new WeakSet<Element>();
let watcher: IntersectionObserver | undefined;

function LevelMeter({ label, read }: { label: string; read: () => number }) {
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const held = useRef(-60);
  const shown = useRef(-1);
  useEffect(() => {
    watcher ??= new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target))));
    const el = root.current!;
    watcher.observe(el);
    return () => watcher!.unobserve(el);
  }, []);
  useTick(() => {
    if (!root.current || !fill.current || !clip.current || !onScreen.has(root.current)) return;
    held.current = Math.max(read(), held.current - 0.8, -60);
    const level = Math.round(Math.min(100, ((held.current + 60) / 60) * 100));
    if (level === shown.current) return;
    shown.current = level;
    fill.current.style.clipPath = `inset(${100 - level}% 0 0 0)`;
    clip.current.hidden = held.current < -0.1;
  });
  return (
    <div className="lvl" ref={root} onPointerEnter={(e) => (e.currentTarget.title = `${label} : ${held.current.toFixed(1)} dBFS`)}>
      <div className="lvl-bar">
        <div className="lvl-fill" ref={fill} />
        <div className="lvl-clip" ref={clip} hidden />
      </div>
      <span className="knob-label">{label}</span>
    </div>
  );
}

function GrMeter({ read }: { read: () => number }) {
  const fill = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useTick(() => {
    if (!fill.current || !text.current) return;
    const gr = Math.min(0, read());
    const shown = `${gr.toFixed(1)} dB`;
    if (shown === text.current.textContent) return;
    text.current.textContent = shown;
    fill.current.style.transform = `scaleX(${Math.min(1, -gr / 24)})`;
  });
  return (
    <div className="gr">
      <span className="knob-label">GR</span>
      <div className="gr-bar">
        <div className="gr-fill" ref={fill} />
      </div>
      <span className="knob-value-text" ref={text} />
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fracX = (f: number) => Math.log(f / 20) / Math.log(1000);
const fracY = (d: number) => 0.5 - clamp(d, -18, 18) / 18 * (56 / 120);

function EqGraph({
  state,
  onBand,
  onHpf,
  rta,
}: {
  state: StripState;
  onBand: (i: number, patch: Partial<EqBandState>) => void;
  onHpf: (freqHz: number) => void;
  rta: AnalyserNode | null;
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
      {rta && <Rta analyser={rta} />}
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

function Rta({ analyser }: { analyser: AnalyserNode }) {
  useFrame();
  const bins = useRef(new Float32Array(analyser.frequencyBinCount));
  analyser.getFloatFrequencyData(bins.current);
  const hzPerBin = analyser.context.sampleRate / analyser.fftSize;
  const pts = Array.from({ length: 120 }, (_, i) => {
    const f = 20 * Math.pow(1000, i / 119);
    const d = bins.current[Math.min(bins.current.length - 1, Math.round(f / hzPerBin))];
    const y = 120 - clamp((d + 100) / 80, 0, 1) * 120;
    return `L${(fracX(f) * 400).toFixed(1)} ${y.toFixed(1)}`;
  });
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M0 120 ${pts.join(" ")} L400 120 Z`} className="eq-rta" />
    </svg>
  );
}

const DYN_MIN = -60;
const dynFrac = (d: number) => clamp((d - DYN_MIN) / -DYN_MIN, 0, 1);

function DynGraph({
  thresholdDb,
  ratio,
  makeupDb = 0,
  kneeDb = 0,
  onThreshold,
  onRatio,
  read,
  thresholdRange,
}: {
  thresholdDb: number;
  ratio: number;
  makeupDb?: number;
  kneeDb?: number;
  onThreshold: (v: number) => void;
  onRatio?: (v: number) => void;
  read: () => { inDb: number; grDb: number } | null;
  thresholdRange: [number, number];
}) {
  useFrame();
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<"thr" | "ratio" | null>(null);
  const T = thresholdDb;
  const out = (x: number) => x + compCurveDb(x, T, ratio, kneeDb) + makeupDb;
  const X = (d: number) => dynFrac(d) * 160;
  const Y = (d: number) => (1 - dynFrac(d)) * 160;
  const live = read();

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const x = DYN_MIN * (1 - clamp((e.clientX - r.left) / r.width, 0, 1));
    const y = DYN_MIN * clamp((e.clientY - r.top) / r.height, 0, 1);
    if (drag.current === "thr") onThreshold(clamp(Math.round(x * 2) / 2, ...thresholdRange));
    else if (onRatio && T < 0) onRatio(clamp(Math.round((1 / (1 - clamp((y - makeupDb) / T, 0, 0.95))) * 10) / 10, 1, 20));
  }
  const node = (key: "thr" | "ratio", x: number, y: number, label: string) => (
    <div
      key={key}
      title={label}
      aria-hidden="true"
      className="eq-node"
      style={{ left: `${dynFrac(x) * 100}%`, top: `${(1 - dynFrac(y)) * 100}%` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = key;
      }}
      onPointerMove={onMove}
      onPointerUp={() => (drag.current = null)}
    >
      {key === "thr" ? "T" : "R"}
    </div>
  );

  return (
    <div className="dyn-graph" ref={wrap}>
      <svg viewBox="0 0 160 160" preserveAspectRatio="none" role="img" aria-label="Courbe de transfert entrée/sortie">
        {[-48, -36, -24, -12].map((d) => (
          <g key={d} className="eq-grid eq-grid--minor">
            <line x1={X(d)} x2={X(d)} y1="0" y2="160" />
            <line x1="0" x2="160" y1={Y(d)} y2={Y(d)} />
          </g>
        ))}
        <line x1="0" y1="160" x2="160" y2="0" className="eq-grid" />
        <path
          d={Array.from({ length: 61 }, (_, i) => `${i ? "L" : "M"}${X(DYN_MIN + i)} ${Y(out(DYN_MIN + i))}`).join(" ")}
          className="eq-path"
        />
        {live && live.inDb > DYN_MIN && (
          <circle cx={X(live.inDb)} cy={Y(live.inDb + live.grDb + makeupDb)} r="4" className="dyn-dot" />
        )}
      </svg>
      <span className="eq-tick">entrée →</span>
      <span className="eq-tick eq-tick--db" style={{ top: "12%" }}>sortie</span>
      {node("thr", T, out(T), "Seuil")}
      {onRatio && node("ratio", 0, out(0), "Ratio")}
    </div>
  );
}

const HIST = 120;

function GrHistory({ read, thresholdDb }: { read: () => { inDb: number; grDb: number; outDb: number } | null; thresholdDb: number }) {
  useFrame();
  const buf = useRef<{ inDb: number; grDb: number; outDb: number }[]>([]);
  const v = read();
  if (v) {
    buf.current.push(v);
    if (buf.current.length > HIST) buf.current.shift();
  }
  const pts = buf.current;
  const X = (i: number) => ((i + HIST - pts.length) / (HIST - 1)) * 400;
  const Y = (d: number) => (1 - dynFrac(d)) * 100;
  const line = (f: (p: (typeof pts)[0]) => number) => pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${f(p).toFixed(1)}`).join(" ");
  const first = pts.length ? X(0).toFixed(1) : "0";
  return (
    <div className="gr-history">
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label="Historique des niveaux et de la réduction de gain">
        {pts.length > 1 && (
          <>
            <path d={`M${first} 100 ${line((p) => Y(p.inDb)).replace(/^M/, "L")} L400 100 Z`} className="eq-rta" />
            <path d={`M${first} 0 ${line((p) => clamp(-p.grDb / 24, 0, 1) * 100).replace(/^M/, "L")} L400 0 Z`} className="gr-hist-gr" />
            <path d={line((p) => Y(p.outDb))} className="eq-path" />
          </>
        )}
        <line x1="0" x2="400" y1={Y(thresholdDb)} y2={Y(thresholdDb)} className="gr-hist-thr" />
      </svg>
      <span className="eq-tick">entrée (gris) · sortie (trait) · réduction (du haut) · seuil (pointillés)</span>
    </div>
  );
}

function Section({
  title,
  on,
  onToggle,
  wide,
  grow,
  help,
  children,
}: {
  title: string;
  help?: HelpTopic;
  on?: boolean;
  onToggle?: () => void;
  wide?: boolean;
  grow?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`cs-section${on === false ? " cs-section--off" : ""}${wide ? " cs-section--wide" : ""}${grow ? " cs-section--grow" : ""}`}
    >
      <header className="cs-head">
        <h2>{title}</h2>
        <div className="cs-head-actions">
          {help && <Help topic={help} />}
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
        </div>
      </header>
      <div className="cs-body">{children}</div>
    </section>
  );
}

const fmtFader = (v: number) => (v <= FADER_MIN_DB ? "−∞" : db(v));
const fmtPan = (v: number) => (Math.abs(v) < 0.005 ? "C" : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`);
const ROUTE_LABEL: Record<Route, string> = { lr: "LR", g1: "Grp 1", g2: "Grp 2" };

function MixFader({
  label,
  value,
  onChange,
  meters = [],
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  meters?: { label: string; read: () => number }[];
}) {
  return (
    <div className="fader-col">
      <div className="fader-wrap">
        <input
          type="range"
          className="fader"
          aria-label={`Fader ${label}`}
          aria-valuetext={fmtFader(value)}
          min={FADER_MIN_DB}
          max={10}
          step={0.5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onDoubleClick={() => onChange(0)}
        />
        {meters.map((m) => (
          <LevelMeter key={m.label} label={m.label} read={m.read} />
        ))}
      </div>
      <span className="knob-value-text">{fmtFader(value)}</span>
    </div>
  );
}

function MuteButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`mx-btn mx-mute${on ? " active" : ""}`} aria-pressed={on} aria-label={`Mute ${label}`} onClick={onClick}>
      Mute
    </button>
  );
}

function SelButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`mx-btn${on ? " active" : ""}`} aria-pressed={on} aria-label={`Sel ${label}`} onClick={onClick}>
      Sel
    </button>
  );
}

const sec = (v: number) => `${v.toFixed(v < 1 ? 2 : 1)} s`;
const pct = (v: number) => `${Math.round(v * 100)} %`;
const FX_KNOBS: Record<keyof FxParams, { label: string; min: number; max: number; log?: boolean; step?: number; format: (v: number) => string }> = {
  decaySec: { label: "Decay", min: 0.1, max: 8, log: true, format: sec },
  preDelayMs: { label: "Pre-delay", min: 0, max: 200, step: 1, format: (v) => `${Math.round(v)} ms` },
  dampHz: { label: "Coupe-haut", min: 1000, max: 20000, log: true, step: 1, format: hz },
  timeMs: { label: "Temps", min: 20, max: 2000, log: true, step: 1, format: (v) => `${Math.round(v)} ms` },
  feedback: { label: "Feedback", min: 0, max: 0.95, step: 0.01, format: pct },
  rateHz: { label: "Vitesse", min: 0.05, max: 5, log: true, format: (v) => `${v.toFixed(2)} Hz` },
  depth: { label: "Depth", min: 0, max: 1, step: 0.01, format: pct },
};
const nearest = (v: number, steps: number[]) => steps.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const MODEL_SNAP: Record<CompModel, (c: CompState) => Partial<CompState>> = {
  standard: () => ({}),
  "16t": () => ({}),
  opto: (c) => ({ ratio: c.ratio >= 6 ? 10 : 3 }),
  bus: (c) => ({
    ratio: nearest(c.ratio, BUS_RATIOS),
    attackSec: nearest(c.attackSec, BUS_ATTACKS),
    releaseSec: nearest(c.releaseSec, BUS_RELEASES),
  }),
};

function StepSelect({
  label,
  value,
  steps,
  format,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  steps: number[];
  format: (v: number) => string;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="knob-sel">
      <span className="knob-label">{label}</span>
      <select className="mx-route" value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))}>
        {steps.map((v) => (
          <option key={v} value={v}>
            {format(v)}
          </option>
        ))}
      </select>
    </label>
  );
}

const fxHelp = (t: FxType): HelpTopic =>
  t === "delay" || t === "pingpong" ? "delay" : t === "chorus" || t === "flanger" || t === "phaser" ? "mod" : "reverb";
type Tab = "in" | "gate" | "trans" | "eq" | "deq" | "comp" | "multi" | "sat" | "trem" | "duck" | "geq" | "limiter" | "sends" | "mutes";
const BANK = 12;

function KeySelect({ value, none, channels, onChange }: { value: number; none: string; channels: ChannelState[]; onChange: (k: number) => void }) {
  return (
    <label className="knob-sel">
      <span className="knob-label">Piloté par</span>
      <select className="mx-route" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        <option value={-1}>{none}</option>
        {channels.map((c, i) => (
          <option key={i} value={i}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}
const TEMPO_NOTES: [string, number][] = [["1/4", 1], ["1/8 pointée", 0.75], ["1/8", 0.5]];

export function ConsolePage() {
  const engine = useAudioEngine();
  const [mix, setMix] = useState<MixState>(() => savedMix("demo", INITIAL_MIX));
  const [sel, setSel] = useState<Sel>(0);
  const [playing, setPlaying] = useState(false);
  const [challenge, setChallenge] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(getDoneChallenges);
  const mixer = useRef<Mixer | null>(null);
  const tracks = useRef<AudioBuffer[] | null>(null);
  const [own, setOwn] = useState<{ mix: MixState; seconds: number; cut: boolean; skipped: string[] } | null>(null);
  const [tab, setTab] = useState<Tab>("in");
  const [bank, setBank] = useState(0);
  const [scenes, setScenes] = useState(getScenes);
  const [storing, setStoring] = useState(false);
  const taps = useRef<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [stored, setStored] = useState(false);
  const position = useRef(0);
  const restored = useRef(false);
  const unsaved = useRef<(() => void) | null>(null);
  const flush = () => {
    unsaved.current?.();
    unsaved.current = null;
  };

  function swapTracks(buffers: AudioBuffer[] | null, next: typeof own, nextMix: MixState) {
    flush();
    engine.dispose();
    mixer.current = null;
    tracks.current = buffers;
    position.current = 0;
    saveSource(next ? "own" : "demo");
    setPlaying(false);
    setOwn(next);
    setChallenge(null);
    setSel(0);
    setBank(0);
    setMix(nextMix);
  }

  async function openFiles(files: File[], fresh: boolean) {
    if (!files.length) return;
    setLoading(true);
    setLoadError("");
    try {
      const { tracks: found, mainDb, buffers, ...info } = await decodeTracks(new OfflineAudioContext(1, 1, 48000), files);
      if (!found.length) {
        setLoadError("Aucun fichier audio lisible. Choisis des fichiers WAV (décompresse d'abord le ZIP).");
        return;
      }
      const flat = mixFor(found, mainDb);
      swapTracks(buffers, { mix: flat, ...info }, fresh ? flat : savedMix("own", flat));
      if (!fresh) return;
      try {
        await saveFiles(files);
        setStored(true);
      } catch {
        setStored(false);
        setLoadError("Pas assez de place dans le navigateur : ces pistes seront perdues en quittant la page.");
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Chargement impossible");
    } finally {
      setLoading(false);
    }
  }

  async function reopen() {
    const files = await loadFiles().catch(() => undefined);
    if (files) await openFiles(files, false);
  }

  async function removeTracks() {
    if (!window.confirm("Supprimer tes pistes et leurs réglages de ce navigateur ?")) return;
    flush();
    await deleteFiles();
    forgetMix("own");
    setStored(false);
    if (own) swapTracks(null, null, savedMix("demo", INITIAL_MIX));
  }

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    void loadFiles()
      .then((files) => {
        if (!files) return;
        setStored(true);
        if (lastSource() === "own") void openFiles(files, false);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (challenge !== null) return;
    unsaved.current = () => saveMix(own ? "own" : "demo", mix);
    const timer = setTimeout(flush, 400);
    return () => clearTimeout(timer);
  }, [mix, own, challenge]);

  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  useEffect(() => mixer.current?.apply(mix), [mix]);
  useEffect(() => () => mixer.current?.stop(), []);

  async function togglePlay() {
    if (playing) {
      position.current = mixer.current?.position ?? 0;
      mixer.current?.stop();
      setPlaying(false);
      return;
    }
    const ctx = await engine.ensureContext();
    mixer.current ??= new Mixer(ctx, mix);
    mixer.current.probe(selStrip(mixer.current));
    tracks.current ??= await renderTracks();
    mixer.current.play(tracks.current, position.current);
    setPlaying(true);
  }

  const duration = tracks.current?.[0]?.duration ?? TRACK_SECONDS;
  const now = () => (playing && mixer.current ? mixer.current.position : position.current);
  function seek(to: number) {
    position.current = Math.min(Math.max(to, 0), duration - 0.05);
    if (playing) mixer.current?.play(tracks.current!, position.current);
  }

  function loadChallenge(i: number | null) {
    flush();
    setChallenge(i);
    setChecked(false);
    setHint(false);
    if (i === null) return setMix(savedMix("demo", INITIAL_MIX));
    setMix(CHALLENGES[i].setup(INITIAL_MIX));
    setSel(CHALLENGES[i].sel);
  }
  const ch = challenge === null ? null : CHALLENGES[challenge];
  const passed = !!ch && ch.criteria.every((k) => k.ok(mix));
  function verify() {
    setChecked(true);
    if (ch && passed) {
      recordChallenge(ch.id);
      setDone(getDoneChallenges());
    }
  }

  const fxIdx = typeof sel === "string" && sel.startsWith("fx") ? Number(sel.slice(2)) : null;
  const grpIdx = typeof sel === "string" && sel.startsWith("g") ? Number(sel.slice(1)) : null;
  const isCh = typeof sel === "number";
  const auxIdx = typeof sel === "string" && sel.startsWith("a") ? Number(sel.slice(1)) : null;
  const bus =
    sel === "main" ? mix.main
    : grpIdx !== null ? mix.groups[grpIdx]
    : auxIdx !== null ? mix.aux[auxIdx]
    : fxIdx !== null ? mix.fx[fxIdx]
    : null;
  const state: StripState = isCh ? mix.channels[sel].strip : (bus?.strip ?? DEFAULT_STRIP);
  const selName = isCh ? mix.channels[sel].name : bus!.name;

  const setChannel = (i: number, patch: Partial<ChannelState>) =>
    setMix((m) => ({ ...m, channels: m.channels.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const setState = (u: StripState | ((s: StripState) => StripState)) =>
    setMix((m) => {
      const f = (s: StripState) => (typeof u === "function" ? u(s) : u);
      if (typeof sel === "number") return { ...m, channels: m.channels.map((c, j) => (j === sel ? { ...c, strip: f(c.strip) } : c)) };
      if (sel === "main") return { ...m, main: { ...m.main, strip: f(m.main.strip) } };
      const at = <T extends { strip: StripState }>(list: T[], i: number | null) => list.map((b, j) => (j === i ? { ...b, strip: f(b.strip) } : b));
      return { ...m, groups: at(m.groups, grpIdx), aux: at(m.aux, auxIdx), fx: at(m.fx, fxIdx) };
    });
  const setBus = (kind: "groups" | "dcas", i: number, patch: Partial<BusState>) =>
    setMix((m) => ({ ...m, [kind]: m[kind].map((b, j) => (j === i ? { ...b, ...patch } : b)) }));
  const setAux = (i: number, patch: Partial<AuxState>) =>
    setMix((m) => ({ ...m, aux: m.aux.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));
  const setFx = (i: number, patch: Partial<FxState>) =>
    setMix((m) => ({ ...m, fx: m.fx.map((f, j) => (j === i ? { ...f, ...patch } : f)) }));

  const set = <K extends keyof StripState>(key: K, value: StripState[K]) =>
    setState((s) => ({ ...s, [key]: value }));
  const setBand = (i: number, patch: Partial<EqBandState>) =>
    setState((s) => ({
      ...s,
      eq: { ...s.eq, bands: s.eq.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) },
    }));
  const setGeq = (i: number, gainDb: number) =>
    setState((s) => ({ ...s, geq: { ...s.geq, gainsDb: s.geq.gainsDb.map((g, j) => (j === i ? gainDb : g)) } }));
  const live = (f: (m: Mixer) => number, idle = -60) => () => (mixer.current && playing ? f(mixer.current) : idle);
  const selStrip = (m: Mixer): ChannelStrip | null =>
    typeof sel === "number" ? m.strips[sel]
    : sel === "main" ? m.main.proc
    : grpIdx !== null ? m.groups[grpIdx].proc
    : auxIdx !== null ? m.auxes[auxIdx].proc
    : fxIdx !== null ? m.fxReturns[fxIdx].proc
    : null;
  useEffect(() => {
    if (mixer.current) mixer.current.probe(selStrip(mixer.current));
  });
  const listenName =
    typeof mix.listen === "number" ? mix.channels[mix.listen].name
    : mix.listen?.startsWith("fx") ? mix.fx[Number(mix.listen.slice(2))].name
    : mix.listen ? (mix.listen.startsWith("a") ? mix.aux : mix.groups)[Number(mix.listen.slice(1))].name
    : null;
  const pafl = (target: Listen, name: string) => (
    <button
      type="button"
      className={`mx-btn mx-pafl${mix.listen === target ? " active" : ""}`}
      aria-pressed={mix.listen === target}
      aria-label={`PAFL ${name}`}
      onClick={() => setMix((m) => ({ ...m, listen: m.listen === target ? null : target }))}
    >
      PAFL
    </button>
  );
  const read = (f: (s: ChannelStrip) => number, idle = -60) =>
    live((m) => {
      const s = selStrip(m);
      return s ? f(s) : idle;
    }, idle);
  const readDyn = (inDb: (s: ChannelStrip) => number, grDb: (s: ChannelStrip) => number) => () => {
    const s = mixer.current && playing ? selStrip(mixer.current) : null;
    return s ? { inDb: inDb(s), grDb: grDb(s) } : null;
  };
  const rta = mixer.current && playing ? (selStrip(mixer.current)?.rta ?? null) : null;
  const stereo = (b: (m: Mixer) => Mixer["main"]) =>
    ["L", "R"].map((label, ch) => ({ label, read: live((m) => b(m).peaksDb[ch]) }));
  const { hpf, gate, eq, deq, comp, geq, limiter } = state;
  const { lpf, delay, trans, multi, sat, trem, duck } = state;
  const tabs: [Tab, string, boolean][] = [
    ["in", isCh ? "Gain · Filtres" : "Filtres", hpf.on || lpf.on || delay.on],
    ...(isCh ? [["gate", "Gate", gate.on] as [Tab, string, boolean]] : []),
    ["trans", "Transients", trans.on],
    ["eq", "EQ", eq.on],
    ["deq", "EQ dynamique", deq.on],
    ["comp", "Compresseur", comp.on],
    ["multi", "Multibande", multi.on],
    ["sat", "Saturation", sat.on],
    ["trem", "Trémolo", trem.on],
    ["duck", "Ducker", duck.on],
    ["geq", "GEQ", geq.on],
    ["limiter", "Limiteur", limiter.on],
    ...(typeof sel === "number"
      ? [
          ["sends", "Envois", [...mix.channels[sel].sends, ...mix.channels[sel].aux].some((x) => x > FADER_MIN_DB)] as [Tab, string, boolean],
          ["mutes", "Groupes de mute", mix.channels[sel].mutes.some(Boolean)] as [Tab, string, boolean],
        ]
      : []),
  ];
  const view = tabs.some(([key]) => key === tab) ? tab : "eq";
  const setDeqBand = (i: number, patch: Partial<DynBandState>) =>
    setState((s) => ({ ...s, deq: { ...s.deq, bands: s.deq.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) } }));

  const module = (key: ModuleKey, extra?: ReactNode) => {
    const spec = MODULES[key];
    const value = state[key] as unknown as Record<string, number> & { on: boolean };
    const initial = DEFAULT_STRIP[key] as unknown as Record<string, number>;
    const update = (patch: Record<string, number | boolean>) => set(key, { ...value, ...patch } as never);
    return (
      <Section title={spec.title} help={spec.help} on={value.on} onToggle={() => update({ on: !value.on })}>
        {spec.knobs.map((k) => (
          <Knob
            key={k.key}
            label={k.label}
            value={value[k.key]}
            min={k.min}
            max={k.max}
            step={k.step}
            log={k.log}
            bipolar={k.bipolar}
            defaultValue={initial[k.key]}
            format={k.format}
            disabled={!value.on}
            onChange={(v) => update({ [k.key]: v })}
          />
        ))}
        {extra}
      </Section>
    );
  };

  function resetSel() {
    if (fxIdx !== null) return setFx(fxIdx, { params: FX_TYPES[mix.fx[fxIdx].type].defaults, strip: DEFAULT_STRIP });
    setState((s) => (isCh ? { ...DEFAULT_STRIP, faderDb: s.faderDb, pan: s.pan } : DEFAULT_STRIP));
  }

  return (
    <div className="console-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>
      <p className="exercise-crumb">Console · Multipiste</p>
      <h1 className="exercise-title">Une petite table de mixage, comme une SQ6</h1>
      <div className="console-intro">
        <Help topic="table" label="Comment marche la table" />
      </div>

      <section className="own-tracks" aria-label="Tes multipistes">
        <label className="btn-secondary">
          {loading ? "Chargement…" : "Ouvrir mes pistes (WAV)"}
          <input
            type="file"
            multiple
            accept="audio/*,.wav"
            disabled={loading}
            onChange={(e) => {
              void openFiles([...(e.target.files ?? [])], true);
              e.target.value = "";
            }}
          />
        </label>
        {own && (
          <button type="button" className="btn-secondary" onClick={() => swapTracks(null, null, savedMix("demo", INITIAL_MIX))}>
            Pistes de démo
          </button>
        )}
        {!own && stored && (
          <button type="button" className="btn-secondary" disabled={loading} onClick={() => void reopen()}>
            Mes pistes
          </button>
        )}
        {stored && (
          <button type="button" className="btn-secondary" disabled={loading} onClick={() => void removeTracks()}>
            Supprimer mes pistes
          </button>
        )}
        {own ? (
          <span className="own-info">
            {own.mix.channels.length} pistes · {own.seconds} s{own.cut ? " (coupé)" : ""}
            {own.mix.main.faderDb < 0 && ` · Main ${own.mix.main.faderDb} dB`}
            {own.skipped.length > 0 && ` · ignorés : ${own.skipped.join(", ")}`}
          </span>
        ) : (
          <a className="own-info" href="https://cambridge-mt.com/ms3/mtk/" target="_blank" rel="noreferrer">
            Télécharger un multipiste
          </a>
        )}
        {loadError && <p className="error">{loadError}</p>}
      </section>

      {!own && (
      <section className="challenges" aria-label="Défis guidés">
        <div className="ch-tabs">
          <button type="button" className={`ch-tab${challenge === null ? " active" : ""}`} onClick={() => loadChallenge(null)}>
            Mode libre
          </button>
          {CHALLENGES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={`ch-tab${challenge === i ? " active" : ""}`}
              aria-pressed={challenge === i}
              title={c.title}
              onClick={() => loadChallenge(i)}
            >
              {done.includes(c.id) && <Check className="icon" size={13} aria-label="réussi" />}
              Défi {i + 1}
            </button>
          ))}
          <span className="ch-count">
            {done.length}/{CHALLENGES.length} réussis
          </span>
        </div>
        {ch && (
          <div className="ch-card">
            <h2>{ch.title}</h2>
            <p>{ch.brief}</p>
            {hint && <p className="ch-hint">{ch.hint}</p>}
            {checked && (
              <ul className="ch-criteria">
                {ch.criteria.map((k) => {
                  const ok = k.ok(mix);
                  return (
                    <li key={k.label} className={ok ? "ok" : "ko"}>
                      {ok ? <Check className="icon" size={15} aria-label="ok" /> : <X className="icon" size={15} aria-label="pas encore" />}
                      {k.label}
                    </li>
                  );
                })}
              </ul>
            )}
            {checked && passed && <p className="ch-passed">Défi réussi. Écoute le résultat, puis passe au suivant.</p>}
            <div className="ch-actions">
              <button type="button" className="btn-primary" onClick={verify}>
                Vérifier
              </button>
              {!hint && (
                <button type="button" className="btn-secondary" onClick={() => setHint(true)}>
                  <Lightbulb className="icon" size={16} />
                  Indice
                </button>
              )}
              <button type="button" className="btn-secondary" onClick={() => loadChallenge(challenge)}>
                <RotateCcw className="icon" size={16} />
                Recommencer
              </button>
              {checked && passed && challenge! + 1 < CHALLENGES.length && (
                <button type="button" className="btn-secondary" onClick={() => loadChallenge(challenge! + 1)}>
                  Défi suivant
                </button>
              )}
            </div>
          </div>
        )}
      </section>
      )}

      <div className="panel-row console-sources">
        <button type="button" className={`panel-btn${playing ? " active" : ""}`} disabled={loading} onClick={() => void togglePlay()}>
          {playing ? <Pause className="icon" size={16} /> : <Play className="icon" size={16} />}
          {playing ? "Pause" : "Lecture multipiste"}
        </button>
        <button type="button" className="panel-btn console-reset" onClick={() => (ch ? loadChallenge(challenge) : setMix(own?.mix ?? INITIAL_MIX))}>
          <RotateCcw className="icon" size={16} />
          Tout remettre à zéro
        </button>
      </div>
      <Transport duration={duration} now={now} onSeek={seek} />

      <div className="mx-tools">
        <span className="knob-label">PAFL</span>
        {([["PFL (avant fader)", false], ["AFL (après fader)", true]] as const).map(([label, afl]) => (
          <button
            key={label}
            type="button"
            className={`cs-in${!!mix.afl === afl ? " active" : ""}`}
            aria-pressed={!!mix.afl === afl}
            onClick={() => setMix((m) => ({ ...m, afl }))}
          >
            {label}
          </button>
        ))}
        {listenName && (
          <button type="button" className="cs-in active" onClick={() => setMix((m) => ({ ...m, listen: null }))}>
            Tu écoutes : {listenName} — revenir au Main
          </button>
        )}
        <div className="mx-set" role="group" aria-label="Groupes de mute">
          <span className="knob-label">Mute</span>
          {mix.muteGroups.map((on, g) => (
            <button
              key={g}
              type="button"
              className={`cs-in mx-mutegroup${on ? " active" : ""}`}
              aria-pressed={on}
              aria-label={`Couper le groupe de mute ${g + 1}`}
              onClick={() => setMix((m) => ({ ...m, muteGroups: m.muteGroups.map((x, j) => (j === g ? !x : x)) }))}
            >
              M{g + 1}
            </button>
          ))}
          <Help topic="muteGroups" />
        </div>
        <div className="mx-set" role="group" aria-label="Scènes">
          <span className="knob-label">Scènes</span>
          {[1, 2, 3, 4].map((slot) => {
            const scene = scenes[slot];
            const usable = !!scene && sameTracks(scene, mix);
            return (
              <button
                key={slot}
                type="button"
                className={`cs-in${usable ? " mx-scene--full" : ""}`}
                aria-label={`${storing ? "Enregistrer la" : "Rappeler la"} scène ${slot}`}
                disabled={!storing && !usable}
                onClick={() => {
                  if (storing) setScenes(saveScene(slot, mix));
                  else if (scene) setMix({ ...revive(scene, mix), afl: scene.afl, listen: null });
                  setStoring(false);
                }}
              >
                {slot}
              </button>
            );
          })}
          <button type="button" className={`cs-in${storing ? " active" : ""}`} aria-pressed={storing} onClick={() => setStoring(!storing)}>
            Enregistrer
          </button>
          <Help topic="scenes" />
        </div>
        {mix.channels.length > BANK && (
          <div className="mx-banks" role="group" aria-label="Banques de pistes">
            {Array.from({ length: Math.ceil(mix.channels.length / BANK) }, (_, b) => (
              <button
                key={b}
                type="button"
                className={`cs-in${bank === b ? " active" : ""}`}
                aria-pressed={bank === b}
                onClick={() => setBank(b)}
              >
                Pistes {b * BANK + 1}–{Math.min(mix.channels.length, (b + 1) * BANK)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mixer" role="group" aria-label="Table de mixage">
        {mix.channels.map((c, i) => Math.floor(i / BANK) === bank && (
          <div key={i} className={`mx-strip${sel === i ? " mx-strip--sel" : ""}`}>
            <span className="mx-name" title={c.name}>{c.name}</span>
            <SelButton on={sel === i} label={c.name} onClick={() => setSel(i)} />
            <select
              className="mx-route"
              aria-label={`Routing ${c.name}`}
              value={c.route}
              onChange={(e) => setChannel(i, { route: e.target.value as Route })}
            >
              {(Object.keys(ROUTE_LABEL) as Route[]).map((r) => (
                <option key={r} value={r}>
                  {ROUTE_LABEL[r]}
                </option>
              ))}
            </select>
            <div className="mx-dcas">
              {c.dcas.map((on, d) => (
                <button
                  key={d}
                  type="button"
                  className={`mx-dca${on ? " active" : ""}`}
                  aria-pressed={on}
                  aria-label={`${c.name} dans ${mix.dcas[d].name}`}
                  title={mix.dcas[d].name}
                  onClick={() => setChannel(i, { dcas: c.dcas.map((x, k) => (k === d ? !x : x)) })}
                >
                  {d + 1}
                </button>
              ))}
            </div>
            <Knob
              label="Pan"
              value={c.strip.pan}
              min={-1}
              max={1}
              step={0.01}
              bipolar
              defaultValue={0}
              format={fmtPan}
              onChange={(pan) => setChannel(i, { strip: { ...c.strip, pan } })}
            />
            <div className="mx-pair">
              <MuteButton on={isMuted(mix, i)} label={c.name} onClick={() => setChannel(i, { mute: !c.mute })} />
              <button
                type="button"
                className={`mx-btn mx-solo${c.solo ? " active" : ""}`}
                aria-pressed={c.solo}
                aria-label={`Solo ${c.name}`}
                onClick={() => setChannel(i, { solo: !c.solo })}
              >
                Solo
              </button>
            </div>
            {pafl(i, c.name)}
            <MixFader
              label={c.name}
              value={c.strip.faderDb}
              onChange={(faderDb) => setChannel(i, { strip: { ...c.strip, faderDb } })}
              meters={[{ label: "Out", read: live((m) => m.strips[i].outputPeakDb) }]}
            />
          </div>
        ))}

        {mix.groups.map((g, i) => (
          <div key={`g${i}`} className={`mx-strip mx-strip--bus${sel === `g${i}` ? " mx-strip--sel" : ""}`}>
            <span className="mx-kind">Grp {i + 1}</span>
            <Help topic="group" />
            <span className="mx-name">{g.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.route === `g${i + 1}`).map((c) => c.name).join(", ") || "—"}
            </span>
            <SelButton on={sel === `g${i}`} label={g.name} onClick={() => setSel(`g${i}`)} />
            <MuteButton on={g.mute} label={g.name} onClick={() => setBus("groups", i, { mute: !g.mute })} />
            {pafl(`g${i}`, g.name)}
            <MixFader
              label={g.name}
              value={g.faderDb}
              onChange={(faderDb) => setBus("groups", i, { faderDb })}
              meters={stereo((m) => m.groups[i])}
            />
          </div>
        ))}

        {mix.fx.map((f, i) => (
          <div key={`fx${i}`} className={`mx-strip mx-strip--bus${sel === `fx${i}` ? " mx-strip--sel" : ""}`}>
            <span className="mx-kind">FX {i + 1}</span>
            <span className="mx-name">{f.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.sends[i] > FADER_MIN_DB).map((c) => c.name).join(", ") || "—"}
            </span>
            <SelButton on={sel === `fx${i}`} label={f.name} onClick={() => setSel(`fx${i}`)} />
            <MuteButton on={f.mute} label={f.name} onClick={() => setFx(i, { mute: !f.mute })} />
            {pafl(`fx${i}`, f.name)}
            <MixFader
              label={`retour ${f.name}`}
              value={f.faderDb}
              onChange={(faderDb) => setFx(i, { faderDb })}
              meters={stereo((m) => m.fxReturns[i])}
            />
          </div>
        ))}

        {mix.aux.map((a, i) => (
          <div key={`a${i}`} className={`mx-strip mx-strip--bus${sel === `a${i}` ? " mx-strip--sel" : ""}`}>
            <span className="mx-kind">Aux {i + 1}</span>
            <Help topic="aux" />
            <span className="mx-name">{a.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.aux[i] > FADER_MIN_DB).map((c) => c.name).join(", ") || "—"}
            </span>
            <SelButton on={sel === `a${i}`} label={a.name} onClick={() => setSel(`a${i}`)} />
            <button type="button" className="mx-btn" aria-label={`${a.name} : avant ou après fader`} onClick={() => setAux(i, { post: !a.post })}>
              {a.post ? "Post" : "Pre"}
            </button>
            <MuteButton on={a.mute} label={a.name} onClick={() => setAux(i, { mute: !a.mute })} />
            {pafl(`a${i}`, a.name)}
            <MixFader label={a.name} value={a.faderDb} onChange={(faderDb) => setAux(i, { faderDb })} meters={stereo((m) => m.auxes[i])} />
          </div>
        ))}

        {mix.dcas.map((d, i) => (
          <div key={`d${i}`} className="mx-strip mx-strip--bus">
            <span className="mx-kind">DCA {i + 1}</span>
            <Help topic="dca" />
            <span className="mx-name">{d.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.dcas[i]).map((c) => c.name).join(", ") || "—"}
            </span>
            <MuteButton on={d.mute} label={d.name} onClick={() => setBus("dcas", i, { mute: !d.mute })} />
            <MixFader label={d.name} value={d.faderDb} onChange={(faderDb) => setBus("dcas", i, { faderDb })} />
          </div>
        ))}

        <div className={`mx-strip mx-strip--bus mx-strip--main${sel === "main" ? " mx-strip--sel" : ""}`}>
          <span className="mx-kind">Master</span>
          <span className="mx-name">{mix.main.name}</span>
          <span className="mx-members" />
          <SelButton on={sel === "main"} label="Main" onClick={() => setSel("main")} />
          <MuteButton on={mix.main.mute} label="Main" onClick={() => setMix((m) => ({ ...m, main: { ...m.main, mute: !m.main.mute } }))} />
          <MixFader
            label="Main"
            value={mix.main.faderDb}
            onChange={(faderDb) => setMix((m) => ({ ...m, main: { ...m.main, faderDb } }))}
            meters={stereo((m) => m.main)}
          />
        </div>
      </div>

      <div className="mx-sel-head">
        <h2>
          {fxIdx !== null ? `Effet FX ${fxIdx + 1} : ${selName}` : `Traitement : ${selName}`}
        </h2>
        <button type="button" className="cs-in" onClick={resetSel}>
          {fxIdx !== null ? "Remettre l'effet à zéro" : isCh ? "Remettre la voie à zéro" : "Remettre le bus à zéro"}
        </button>
      </div>

      {fxIdx !== null &&
        (() => {
          const f = mix.fx[fxIdx];
          const def = FX_TYPES[f.type].defaults;
          return (
            <div className="strip">
              <Section title="Type d'effet" help={fxHelp(f.type)}>
                <select
                  className="mx-route fx-type"
                  aria-label={`Type de l'effet FX ${fxIdx + 1}`}
                  value={f.type}
                  onChange={(e) => {
                    const type = e.target.value as FxType;
                    setFx(fxIdx, { type, name: FX_TYPES[type].label, params: FX_TYPES[type].defaults });
                  }}
                >
                  {(Object.keys(FX_TYPES) as FxType[]).map((t) => (
                    <option key={t} value={t}>
                      {FX_TYPES[t].label}
                    </option>
                  ))}
                </select>
              </Section>
              <Section title="Réglages" grow>
                {FX_TYPES[f.type].params.map((k) => {
                  const spec = FX_KNOBS[k];
                  return (
                    <Knob
                      key={k}
                      label={k === "decaySec" && f.type === "gated" ? "Gate" : spec.label}
                      value={f.params[k]}
                      min={spec.min}
                      max={spec.max}
                      log={spec.log}
                      step={spec.step}
                      defaultValue={def[k]}
                      format={spec.format}
                      onChange={(v) => setFx(fxIdx, { params: { ...f.params, [k]: v } })}
                    />
                  );
                })}
                {(f.type === "delay" || f.type === "pingpong") && (
                  <div className="fx-tempo">
                    <button
                      type="button"
                      className="cs-in"
                      onClick={() => {
                        taps.current = [...taps.current, performance.now()].slice(-6);
                        const timeMs = tapTempoMs(taps.current);
                        if (timeMs) setFx(fxIdx, { params: { ...f.params, timeMs } });
                      }}
                    >
                      Tap tempo
                    </button>
                    {!own && <span className="knob-label">Tempo {TRACK_BPM} BPM</span>}
                    {!own && TEMPO_NOTES.map(([label, beats]) => (
                      <button
                        key={label}
                        type="button"
                        className="cs-in"
                        onClick={() => setFx(fxIdx, { params: { ...f.params, timeMs: Math.round((60000 / TRACK_BPM) * beats) } })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </Section>
            </div>
          );
        })()}
        <div className="cs-tabs" role="group" aria-label="Module à régler">
          {tabs.map(([key, label, lit]) => (
            <button
              key={key}
              type="button"
              className={`cs-tab${view === key ? " active" : ""}${lit ? " lit" : ""}`}
              aria-pressed={view === key}
              onClick={() => setTab(key)}
            >
              {label}
              {lit && <span className="cs-dot" aria-label="allumé" />}
            </button>
          ))}
        </div>
        <div className="strip">
          {view === "in" && isCh && (
            <Section title="Gain" help="gain">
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
              <button
                type="button"
                className={`cs-in cs-phase${state.polarity ? " active" : ""}`}
                aria-pressed={state.polarity}
                aria-label="Inverser la polarité"
                title="Inverser la polarité (phase)"
                onClick={() => set("polarity", !state.polarity)}
              >
                Ø
              </button>
              <LevelMeter label="In" read={read((s) => s.inputPeakDb)} />
            </Section>
          )}

          {view === "in" && (
          <Section title="HPF" help="hpf" on={hpf.on} onToggle={() => set("hpf", { ...hpf, on: !hpf.on })}>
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
          )}

          {view === "in" && module("lpf")}
          {view === "in" && module("delay")}
          {view === "trans" && module("trans")}
          {view === "multi" &&
            module(
              "multi",
              ["Grave", "Médium", "Aigu"].map((label, b) => (
                <div key={label} className="multi-gr">
                  <span className="knob-label">{label}</span>
                  <GrMeter read={read((s) => s.multiGrDb(b), 0)} />
                </div>
              )),
            )}
          {view === "sat" && module("sat")}
          {view === "trem" && module("trem")}
          {view === "duck" &&
            module(
              "duck",
              <>
                <KeySelect value={duck.key} none="Choisir une voie" channels={mix.channels} onChange={(key) => set("duck", { ...duck, key })} />
                <GrMeter read={read((s) => s.duckGrDb, 0)} />
              </>,
            )}
          {view === "gate" && (
            <Section title="Gate" help="gate" on={gate.on} onToggle={() => set("gate", { ...gate, on: !gate.on })}>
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
                label="Range"
                value={gate.rangeDb}
                min={0}
                max={80}
                step={1}
                defaultValue={80}
                format={(v) => `${Math.round(v)} dB`}
                disabled={!gate.on}
                onChange={(v) => set("gate", { ...gate, rangeDb: v })}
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
              <Knob
                label="Key HPF"
                value={gate.keyHpfHz}
                min={20}
                max={2000}
                log
                step={1}
                defaultValue={20}
                format={hz}
                disabled={!gate.on}
                onChange={(v) => set("gate", { ...gate, keyHpfHz: v })}
              />
              <Knob
                label="Key LPF"
                value={gate.keyLpfHz}
                min={200}
                max={20000}
                log
                step={1}
                defaultValue={20000}
                format={hz}
                disabled={!gate.on}
                onChange={(v) => set("gate", { ...gate, keyLpfHz: v })}
              />
              <GrMeter read={read((s) => s.gateGrDb, 0)} />
            </Section>
          )}

          {view === "eq" && (
          <Section title="EQ" help="eq" grow on={eq.on} onToggle={() => set("eq", { ...eq, on: !eq.on })}>
            <EqGraph
              state={state}
              onBand={setBand}
              onHpf={(freqHz) => setState((s) => ({ ...s, hpf: { ...s.hpf, freqHz } }))}
              rta={rta}
            />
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

          )}

          {view === "deq" && (
          <Section title="EQ dynamique" help="deq" on={deq.on} onToggle={() => set("deq", { ...deq, on: !deq.on })}>
            {deq.bands.map((b, i) => (
              <div key={i} className="eq-col deq-col">
                <span className="eq-col-name">
                  Bande {i + 1}{" "}
                  <button
                    type="button"
                    className={`cs-in${b.on ? " active" : ""}`}
                    aria-pressed={b.on}
                    aria-label={`Bande dynamique ${i + 1}`}
                    disabled={!deq.on}
                    onClick={() => setDeqBand(i, { on: !b.on })}
                  >
                    On
                  </button>
                </span>
                <Knob
                  label="Freq"
                  value={b.freqHz}
                  min={40}
                  max={16000}
                  log
                  step={1}
                  defaultValue={DEFAULT_STRIP.deq.bands[i].freqHz}
                  format={hz}
                  disabled={!deq.on || !b.on}
                  onChange={(v) => setDeqBand(i, { freqHz: v })}
                />
                <Knob
                  label="Q"
                  value={b.q}
                  min={0.5}
                  max={8}
                  log
                  step={0.1}
                  defaultValue={DEFAULT_STRIP.deq.bands[i].q}
                  format={(v) => v.toFixed(1)}
                  disabled={!deq.on || !b.on}
                  onChange={(v) => setDeqBand(i, { q: v })}
                />
                <Knob
                  label="Thresh"
                  value={b.thresholdDb}
                  min={-60}
                  max={0}
                  step={0.5}
                  defaultValue={DEFAULT_STRIP.deq.bands[i].thresholdDb}
                  format={db}
                  disabled={!deq.on || !b.on}
                  onChange={(v) => setDeqBand(i, { thresholdDb: v })}
                />
                <Knob
                  label="Range"
                  value={b.rangeDb}
                  min={0}
                  max={18}
                  step={0.5}
                  defaultValue={6}
                  format={(v) => `−${v.toFixed(1)} dB`}
                  disabled={!deq.on || !b.on}
                  onChange={(v) => setDeqBand(i, { rangeDb: v })}
                />
                <GrMeter read={read((s) => s.deqGrDb(i), 0)} />
              </div>
            ))}
          </Section>
          )}

          {view === "comp" && (
          <Section title="Compresseur" help="comp" grow on={comp.on} onToggle={() => set("comp", { ...comp, on: !comp.on })}>
            <div className="comp-models" role="group" aria-label="Modèle de compresseur">
              {(Object.keys(COMP_MODELS) as CompModel[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`cs-in${comp.model === k ? " active" : ""}`}
                  aria-pressed={comp.model === k}
                  onClick={() => set("comp", { ...comp, model: k, ...MODEL_SNAP[k](comp) })}
                >
                  {COMP_MODELS[k].label}
                </button>
              ))}
            </div>
            <div className="comp-graphs">
              <DynGraph
                thresholdDb={comp.thresholdDb}
                ratio={comp.ratio}
                makeupDb={comp.makeupDb}
                kneeDb={compModel(comp).kneeDb}
                thresholdRange={[-46, 0]}
                onThreshold={(v) => set("comp", { ...comp, thresholdDb: v })}
                onRatio={comp.model === "standard" || comp.model === "16t" ? (v) => set("comp", { ...comp, ratio: v }) : undefined}
                read={readDyn((s) => s.compInDb, (s) => s.compGrDb)}
              />
              <GrHistory
                thresholdDb={comp.thresholdDb}
                read={() => {
                  const s = mixer.current && playing ? selStrip(mixer.current) : null;
                  return s && comp.on ? { inDb: s.compInDb, grDb: s.compGrDb, outDb: s.compInDb + s.compGrDb + comp.makeupDb } : null;
                }}
              />
            </div>
            <div className="dyn-knobs dyn-knobs--wide">
              <Knob
                label={comp.model === "opto" ? "Peak red." : "Thresh"}
                value={comp.thresholdDb}
                min={-46}
                max={0}
                step={0.5}
                defaultValue={-20}
                format={db}
                disabled={!comp.on}
                onChange={(v) => set("comp", { ...comp, thresholdDb: v })}
              />
              {(comp.model === "standard" || comp.model === "16t") && (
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
              )}
              {comp.model === "opto" && (
                <div className="knob-sel">
                  <span className="knob-label">Mode</span>
                  {([["Compress", 3], ["Limit", 10]] as const).map(([label, r]) => (
                    <button
                      key={label}
                      type="button"
                      className={`cs-in${comp.ratio === r ? " active" : ""}`}
                      aria-pressed={comp.ratio === r}
                      disabled={!comp.on}
                      onClick={() => set("comp", { ...comp, ratio: r })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {comp.model === "bus" && (
                <>
                  <StepSelect label="Ratio" value={comp.ratio} steps={BUS_RATIOS} format={(v) => `${v}:1`} disabled={!comp.on} onChange={(ratio) => set("comp", { ...comp, ratio })} />
                  <StepSelect label="Attack" value={comp.attackSec} steps={BUS_ATTACKS} format={ms} disabled={!comp.on} onChange={(attackSec) => set("comp", { ...comp, attackSec })} />
                  <StepSelect
                    label="Release"
                    value={comp.autoRelease ? 0 : comp.releaseSec}
                    steps={[0, ...BUS_RELEASES]}
                    format={(v) => (v === 0 ? "Auto" : `${v} s`)}
                    disabled={!comp.on}
                    onChange={(v) => set("comp", { ...comp, autoRelease: v === 0, releaseSec: v || comp.releaseSec })}
                  />
                </>
              )}
              {comp.model === "standard" && (
                <>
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
                    label="Knee"
                    value={comp.kneeDb}
                    min={0}
                    max={12}
                    step={0.5}
                    defaultValue={0}
                    format={(v) => `${v.toFixed(1)} dB`}
                    disabled={!comp.on}
                    onChange={(v) => set("comp", { ...comp, kneeDb: v })}
                  />
                  <div className="knob-sel">
                    <span className="knob-label">Détection</span>
                    {([["Peak", false], ["RMS", true]] as const).map(([label, rms]) => (
                      <button
                        key={label}
                        type="button"
                        className={`cs-in${comp.rms === rms ? " active" : ""}`}
                        aria-pressed={comp.rms === rms}
                        disabled={!comp.on}
                        onClick={() => set("comp", { ...comp, rms })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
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
              <Knob
                label="Mix"
                value={comp.mix}
                min={0}
                max={1}
                step={0.01}
                defaultValue={1}
                format={pct}
                disabled={!comp.on}
                onChange={(v) => set("comp", { ...comp, mix: v })}
              />
              <KeySelect value={comp.key} none="Sa propre voie" channels={mix.channels} onChange={(key) => set("comp", { ...comp, key })} />
              <GrMeter read={read((s) => s.compGrDb, 0)} />
            </div>
          </Section>
          )}

          {view === "geq" && (
          <Section title="GEQ 31 bandes" help="geq" wide on={geq.on} onToggle={() => set("geq", { ...geq, on: !geq.on })}>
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

          )}

          {view === "limiter" && (
          <Section title="Limiteur" help="limiter" on={limiter.on} onToggle={() => set("limiter", { ...limiter, on: !limiter.on })}>
            <DynGraph
              thresholdDb={limiter.ceilingDb}
              ratio={Infinity}
              thresholdRange={[-24, 0]}
              onThreshold={(v) => set("limiter", { ...limiter, ceilingDb: v })}
              read={readDyn((s) => s.limInDb, (s) => s.limiterGrDb)}
            />
            <div className="dyn-knobs">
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
              <Knob
                label="Release"
                value={limiter.releaseSec}
                min={0.005}
                max={1}
                log
                defaultValue={0.05}
                format={ms}
                disabled={!limiter.on}
                onChange={(v) => set("limiter", { ...limiter, releaseSec: v })}
              />
              <GrMeter read={read((s) => s.limiterGrDb, 0)} />
            </div>
          </Section>

          )}

          {view === "sends" && typeof sel === "number" && (
            <Section title="Retours" help="aux">
              {mix.aux.map((a, k) => (
                <Knob
                  key={k}
                  label={a.name}
                  value={mix.channels[sel].aux[k]}
                  min={FADER_MIN_DB}
                  max={10}
                  step={0.5}
                  defaultValue={FADER_MIN_DB}
                  format={fmtFader}
                  onChange={(v) => setChannel(sel, { aux: mix.channels[sel].aux.map((x, j) => (j === k ? v : x)) })}
                />
              ))}
            </Section>
          )}
          {view === "mutes" && typeof sel === "number" && (
            <Section title="Groupes de mute" help="muteGroups">
              {mix.channels[sel].mutes.map((on, g) => (
                <button
                  key={g}
                  type="button"
                  className={`cs-in${on ? " active" : ""}`}
                  aria-pressed={on}
                  aria-label={`Voie dans le groupe de mute ${g + 1}`}
                  onClick={() => setChannel(sel, { mutes: mix.channels[sel].mutes.map((x, j) => (j === g ? !x : x)) })}
                >
                  M{g + 1}
                </button>
              ))}
            </Section>
          )}
          {view === "sends" && typeof sel === "number" && (
            <Section title="Envois FX" help="sends">
              {mix.fx.map((_, k) => (
                <Knob
                  key={k}
                  label={mix.fx[k].name}
                  value={mix.channels[sel].sends[k]}
                  min={FADER_MIN_DB}
                  max={10}
                  step={0.5}
                  defaultValue={FADER_MIN_DB}
                  format={fmtFader}
                  onChange={(v) => setChannel(sel, { sends: mix.channels[sel].sends.map((x, j) => (j === k ? v : x)) })}
                />
              ))}
            </Section>
          )}
        </div>
    </div>
  );
}
