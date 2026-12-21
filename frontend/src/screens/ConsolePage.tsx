import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Lightbulb, Play, RotateCcw, Square, X } from "lucide-react";
import { useAudioEngine } from "../audio/useAudioEngine";
import { Mixer, type BusState, type ChannelState, type MixState, type Route } from "../audio/Mixer";
import { renderTracks } from "../audio/tracks";
import { CHALLENGES, INITIAL_MIX } from "./consoleChallenges";
import { getDoneChallenges, recordChallenge } from "../state/sessionScore";
import {
  type ChannelStrip,
  DEFAULT_STRIP,
  FADER_MIN_DB,
  GEQ_FREQS,
  stripResponseDb,
  type EqBandState,
  type StripState,
} from "../audio/ChannelStrip";
import { Knob } from "../components/Knob";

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

const fmtFader = (v: number) => (v <= FADER_MIN_DB ? "−∞" : db(v));
const fmtPan = (v: number) => (Math.abs(v) < 0.005 ? "C" : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`);
const ROUTE_LABEL: Record<Route, string> = { lr: "LR", g1: "Grp 1", g2: "Grp 2" };

/** Vertical fader + optional meters, shared by every mixer strip. */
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

export function ConsolePage() {
  const engine = useAudioEngine();
  const [mix, setMix] = useState<MixState>(INITIAL_MIX);
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [challenge, setChallenge] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState(getDoneChallenges);
  const mixer = useRef<Mixer | null>(null);
  const tracks = useRef<AudioBuffer[] | null>(null);

  useEffect(() => mixer.current?.apply(mix), [mix]);
  useEffect(() => () => mixer.current?.stop(), []);

  async function togglePlay() {
    if (playing) {
      mixer.current?.stop();
      setPlaying(false);
      return;
    }
    const ctx = await engine.ensureContext();
    mixer.current ??= new Mixer(ctx, mix);
    tracks.current ??= await renderTracks();
    mixer.current.play(tracks.current);
    setPlaying(true);
  }

  function loadChallenge(i: number | null) {
    setChallenge(i);
    setChecked(false);
    setHint(false);
    if (i === null) return;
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

  const state = mix.channels[sel].strip;
  const setChannel = (i: number, patch: Partial<ChannelState>) =>
    setMix((m) => ({ ...m, channels: m.channels.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  /** Updates the selected channel's processing. */
  const setState = (u: StripState | ((s: StripState) => StripState)) =>
    setMix((m) => ({
      ...m,
      channels: m.channels.map((c, j) => (j === sel ? { ...c, strip: typeof u === "function" ? u(c.strip) : u } : c)),
    }));
  const setBus = (kind: "groups" | "dcas", i: number, patch: Partial<BusState>) =>
    setMix((m) => ({ ...m, [kind]: m[kind].map((b, j) => (j === i ? { ...b, ...patch } : b)) }));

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
  const read = (f: (s: ChannelStrip) => number, idle = -60) => live((m) => f(m.strips[sel]), idle);
  const stereo = (bus: (m: Mixer) => Mixer["main"]) =>
    ["L", "R"].map((label, ch) => ({ label, read: live((m) => bus(m).peaksDb[ch]) }));
  const { hpf, gate, eq, comp, geq, limiter } = state;

  return (
    <div className="console-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>
      <p className="exercise-crumb">Console · Multipiste</p>
      <h1 className="exercise-title">Une petite table de mixage, comme une SQ6</h1>
      <p className="exercise-sub">
        Six pistes jouent ensemble. <strong>Sel</strong> ouvre le traitement d'une voie en dessous (gain, coupe-bas,
        gate, EQ, compresseur, limiteur). Chaque voie part vers le <strong>Main LR</strong> ou vers un{" "}
        <strong>groupe</strong>. Double-clic sur un fader ou un bouton pour le remettre à zéro.
      </p>
      <ul className="mx-legend">
        <li>
          <strong>Groupe</strong> : les voies y sont additionnées, puis passent par son fader. C'est un vrai bus audio
          (on pourrait y mettre un compresseur de bus).
        </li>
        <li>
          <strong>DCA</strong> : aucun son ne le traverse. Il décale à distance les faders des voies qui lui sont
          assignées (boutons 1–4 sur chaque voie), et son Mute les coupe toutes.
        </li>
      </ul>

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

      <div className="panel-row console-sources">
        <button type="button" className={`panel-btn${playing ? " active" : ""}`} onClick={() => void togglePlay()}>
          {playing ? <Square className="icon" size={16} /> : <Play className="icon" size={16} />}
          {playing ? "Stop" : "Lecture multipiste"}
        </button>
        <button type="button" className="panel-btn console-reset" onClick={() => (ch ? loadChallenge(challenge) : setMix(INITIAL_MIX))}>
          <RotateCcw className="icon" size={16} />
          Tout remettre à zéro
        </button>
      </div>

      <div className="mixer" role="group" aria-label="Table de mixage">
        {mix.channels.map((c, i) => (
          <div key={i} className={`mx-strip${sel === i ? " mx-strip--sel" : ""}`}>
            <span className="mx-name">{c.name}</span>
            <button
              type="button"
              className={`mx-btn${sel === i ? " active" : ""}`}
              aria-pressed={sel === i}
              aria-label={`Sel ${c.name}`}
              onClick={() => setSel(i)}
            >
              Sel
            </button>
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
              <MuteButton on={c.mute} label={c.name} onClick={() => setChannel(i, { mute: !c.mute })} />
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
            <MixFader
              label={c.name}
              value={c.strip.faderDb}
              onChange={(faderDb) => setChannel(i, { strip: { ...c.strip, faderDb } })}
              meters={[{ label: "Out", read: live((m) => m.strips[i].outputPeakDb) }]}
            />
          </div>
        ))}

        {mix.groups.map((g, i) => (
          <div key={`g${i}`} className="mx-strip mx-strip--bus">
            <span className="mx-kind">Grp {i + 1}</span>
            <span className="mx-name">{g.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.route === `g${i + 1}`).map((c) => c.name).join(", ") || "—"}
            </span>
            <MuteButton on={g.mute} label={g.name} onClick={() => setBus("groups", i, { mute: !g.mute })} />
            <MixFader
              label={g.name}
              value={g.faderDb}
              onChange={(faderDb) => setBus("groups", i, { faderDb })}
              meters={stereo((m) => m.groups[i])}
            />
          </div>
        ))}

        {mix.dcas.map((d, i) => (
          <div key={`d${i}`} className="mx-strip mx-strip--bus">
            <span className="mx-kind">DCA {i + 1}</span>
            <span className="mx-name">{d.name}</span>
            <span className="mx-members">
              {mix.channels.filter((c) => c.dcas[i]).map((c) => c.name).join(", ") || "—"}
            </span>
            <MuteButton on={d.mute} label={d.name} onClick={() => setBus("dcas", i, { mute: !d.mute })} />
            <MixFader label={d.name} value={d.faderDb} onChange={(faderDb) => setBus("dcas", i, { faderDb })} />
          </div>
        ))}

        <div className="mx-strip mx-strip--bus mx-strip--main">
          <span className="mx-kind">Master</span>
          <span className="mx-name">{mix.main.name}</span>
          <span className="mx-members" />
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
        <h2>Traitement : {mix.channels[sel].name}</h2>
        <button
          type="button"
          className="cs-in"
          onClick={() => setState((s) => ({ ...DEFAULT_STRIP, faderDb: s.faderDb, pan: s.pan }))}
        >
          Remettre la voie à zéro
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

      </div>
    </div>
  );
}
