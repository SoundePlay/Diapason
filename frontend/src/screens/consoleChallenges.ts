import { DEFAULT_STRIP, FADER_MIN_DB, type StripState } from "../audio/ChannelStrip";
import { effectiveFaderDb, type ChannelState, type MixState, type Route } from "../audio/Mixer";
import { TRACK_NAMES } from "../audio/tracks";

const channel = (name: string, route: Route, dcas: boolean[], pan = 0): ChannelState => ({
  name,
  strip: { ...DEFAULT_STRIP, pan },
  route,
  mute: false,
  solo: false,
  dcas,
});
const RYTHM = [true, false, false, false];
const HARMO = [false, true, false, false];

export const INITIAL_MIX: MixState = {
  channels: [
    channel(TRACK_NAMES[0], "g1", RYTHM),
    channel(TRACK_NAMES[1], "g1", RYTHM),
    channel(TRACK_NAMES[2], "g1", RYTHM, 0.3),
    channel(TRACK_NAMES[3], "lr", RYTHM),
    channel(TRACK_NAMES[4], "lr", HARMO, -0.25),
    channel(TRACK_NAMES[5], "lr", HARMO, 0.2),
  ],
  groups: [
    { name: "Batterie", faderDb: 0, mute: false },
    { name: "Groupe 2", faderDb: 0, mute: false },
  ],
  dcas: [
    { name: "Rythmique", faderDb: 0, mute: false },
    { name: "Harmonie", faderDb: 0, mute: false },
    { name: "DCA 3", faderDb: 0, mute: false },
    { name: "DCA 4", faderDb: 0, mute: false },
  ],
  main: { name: "Main LR", faderDb: 0, mute: false },
};

const KICK = 0, SNARE = 1, HAT = 2, BASS = 3, KEYS = 4, LEAD = 5;
const DRUMS = [KICK, SNARE, HAT];
/** Every stem is normalized to this peak (see tracks.ts). */
const TRACK_PEAK_DB = -12;

const between = (v: number, lo: number, hi: number) => v >= lo && v <= hi;
const inPeak = (s: StripState) => TRACK_PEAK_DB + s.trimDb;
const editStrip = (m: MixState, i: number, patch: (s: StripState) => Partial<StripState>): MixState => ({
  ...m,
  channels: m.channels.map((c, j) => (j === i ? { ...c, strip: { ...c.strip, ...patch(c.strip) } } : c)),
});
const editChannels = (m: MixState, patch: (c: ChannelState, i: number) => Partial<ChannelState>): MixState => ({
  ...m,
  channels: m.channels.map((c, i) => ({ ...c, ...patch(c, i) })),
});

export interface Criterion {
  label: string;
  ok: (m: MixState) => boolean;
}

export interface Challenge {
  id: string;
  title: string;
  /** Channel opened with Sel when the challenge loads. */
  sel: number;
  brief: string;
  hint: string;
  setup: (m: MixState) => MixState;
  criteria: Criterion[];
}

export const CHALLENGES: Challenge[] = [
  {
    id: "gain-staging",
    title: "Gain staging du kick",
    sel: KICK,
    brief:
      "Le kick arrive beaucoup trop fort : le meter In tape dans le rouge. Règle-le pour que ses crêtes tombent entre −18 et −6 dBFS, la zone de travail d'une console numérique.",
    hint: "Le niveau d'entrée se règle au Trim, pas au fader. Les pistes arrivent à −12 dBFS crête quand le Trim est à 0 dB.",
    setup: (m) => editStrip(m, KICK, () => ({ trimDb: 16 })),
    criteria: [
      { label: "Crêtes au meter In entre −18 et −6 dBFS", ok: (m) => between(inPeak(m.channels[KICK].strip), -18, -6) },
      { label: "Le fader du kick reste autour de 0 dB (±3 dB)", ok: (m) => Math.abs(m.channels[KICK].strip.faderDb) <= 3 },
    ],
  },
  {
    id: "hpf-keys",
    title: "Nettoyer le grave des claviers",
    sel: KEYS,
    brief:
      "Les claviers n'ont rien d'utile tout en bas, mais ce grave se mélange à la basse. Coupe-le sur les Claviers, sans toucher à la basse.",
    hint: "La note la plus grave des claviers est un Fa à 175 Hz. Un coupe-bas entre 80 et 160 Hz retire le bas sans entamer les notes.",
    setup: (m) => m,
    criteria: [
      { label: "HPF des Claviers actif", ok: (m) => m.channels[KEYS].strip.hpf.on },
      { label: "Fréquence de coupure entre 80 et 160 Hz", ok: (m) => between(m.channels[KEYS].strip.hpf.freqHz, 80, 160) },
      { label: "La basse garde tout son grave (pas de HPF au-dessus de 40 Hz)", ok: (m) => !m.channels[BASS].strip.hpf.on || m.channels[BASS].strip.hpf.freqHz <= 40 },
    ],
  },
  {
    id: "kick-gate",
    title: "Ouvrir le gate du kick",
    sel: KICK,
    brief:
      "Le gate du kick est réglé de travers : il ne s'ouvre jamais, le kick a disparu. Fais-le s'ouvrir sur chaque coup sans abîmer l'attaque, puis se refermer vite pour couper la traîne.",
    hint: "Le seuil doit être sous la crête du coup (−12 dBFS ici), mais pas trop bas sinon le gate ne se referme plus. Attaque de l'ordre de la milliseconde, release de 50 à 300 ms.",
    setup: (m) =>
      editStrip(m, KICK, (s) => ({ gate: { ...s.gate, on: true, thresholdDb: 0, attackSec: 0.05, releaseSec: 1.5 } })),
    criteria: [
      { label: "Gate actif", ok: (m) => m.channels[KICK].strip.gate.on },
      {
        label: "Seuil entre 6 et 28 dB sous la crête du kick",
        ok: (m) => {
          const s = m.channels[KICK].strip;
          return between(inPeak(s) - s.gate.thresholdDb, 6, 28);
        },
      },
      { label: "Attaque de 2 ms ou moins (le claquant passe)", ok: (m) => m.channels[KICK].strip.gate.attackSec <= 0.002 },
      { label: "Release entre 50 et 300 ms", ok: (m) => between(m.channels[KICK].strip.gate.releaseSec, 0.05, 0.3) },
    ],
  },
  {
    id: "snare-comp",
    title: "Compresser la caisse claire",
    sel: SNARE,
    brief:
      "La caisse claire est écrasée : plus d'attaque, et ça pompe. Vise une compression de batterie classique : 3 à 8 dB de réduction sur les coups, le transitoire qui passe, et un retour au repos avant le coup suivant.",
    hint: "Réduction ≈ (crête − seuil) × (1 − 1/ratio). Une attaque de 5 à 40 ms laisse passer le claquant. À 100 bpm un temps dure 600 ms : un release de 50 à 400 ms revient à temps.",
    setup: (m) =>
      editStrip(m, SNARE, (s) => ({
        comp: { ...s.comp, on: true, thresholdDb: -40, ratio: 20, attackSec: 0.0003, releaseSec: 1 },
      })),
    criteria: [
      { label: "Compresseur actif", ok: (m) => m.channels[SNARE].strip.comp.on },
      { label: "Ratio entre 2:1 et 6:1", ok: (m) => between(m.channels[SNARE].strip.comp.ratio, 2, 6) },
      {
        label: "Réduction théorique de 3 à 8 dB sur la crête",
        ok: (m) => {
          const s = m.channels[SNARE].strip;
          return between((inPeak(s) - s.comp.thresholdDb) * (1 - 1 / s.comp.ratio), 3, 8);
        },
      },
      { label: "Attaque entre 5 et 40 ms", ok: (m) => between(m.channels[SNARE].strip.comp.attackSec, 0.005, 0.04) },
      { label: "Release entre 50 et 400 ms", ok: (m) => between(m.channels[SNARE].strip.comp.releaseSec, 0.05, 0.4) },
    ],
  },
  {
    id: "drum-group",
    title: "Router la batterie",
    sel: KICK,
    brief:
      "Tout part directement au Main. Envoie kick, caisse claire et charleston dans le groupe 1 « Batterie » et laisse les autres voies sur le Main LR : tu pourras ensuite monter ou couper toute la batterie avec un seul fader.",
    hint: "Le menu sous Sel de chaque voie choisit sa destination : LR, Grp 1 ou Grp 2.",
    setup: (m) => editChannels(m, () => ({ route: "lr" })),
    criteria: [
      { label: "Kick, caisse claire et charleston sur Grp 1", ok: (m) => DRUMS.every((i) => m.channels[i].route === "g1") },
      { label: "Basse, claviers et lead restent sur LR", ok: (m) => [BASS, KEYS, LEAD].every((i) => m.channels[i].route === "lr") },
    ],
  },
  {
    id: "dca-band",
    title: "Un DCA pour les musiciens",
    sel: BASS,
    brief:
      "On te demande « un peu moins de musique » pendant que la batterie reste. Assigne Basse, Claviers et Lead au DCA 3 (et rien d'autre), puis baisse le DCA 3 de 4 à 8 dB. Les faders des voies, eux, ne bougent pas.",
    hint: "Les boutons 1 à 4 de chaque voie l'assignent aux DCA. Un DCA ne transporte pas de son : il décale les faders de ses voies, qui gardent leur réglage.",
    setup: (m) => editChannels(m, () => ({ dcas: [false, false, false, false] })),
    criteria: [
      { label: "Basse, Claviers et Lead assignés au DCA 3", ok: (m) => [BASS, KEYS, LEAD].every((i) => m.channels[i].dcas[2]) },
      { label: "Aucune voie de batterie dans le DCA 3", ok: (m) => DRUMS.every((i) => !m.channels[i].dcas[2]) },
      { label: "DCA 3 baissé de 4 à 8 dB", ok: (m) => between(m.dcas[2].faderDb, -8, -4) },
      { label: "Faders de ces trois voies toujours à 0 dB", ok: (m) => [BASS, KEYS, LEAD].every((i) => m.channels[i].strip.faderDb === 0) },
    ],
  },
  {
    id: "no-sound",
    title: "Dépannage : plus rien ne sort",
    sel: LEAD,
    brief:
      "Après la balance, la console ne sort plus rien. Retrouve un mix où les six voies s'entendent. Comme sur une vraie table, cherche ce qui coupe le son entre la voie et le Main.",
    hint: "Regarde dans l'ordre : solos actifs, mutes de voie, mutes de DCA, faders de groupe et de Main.",
    setup: (m) => ({
      ...editChannels(m, (_, i) => ({ solo: i === LEAD, mute: i === SNARE })),
      dcas: m.dcas.map((d, i) => (i === 1 ? { ...d, mute: true } : d)),
      groups: m.groups.map((g, i) => (i === 0 ? { ...g, faderDb: FADER_MIN_DB } : g)),
    }),
    criteria: [
      { label: "Aucun solo actif", ok: (m) => m.channels.every((c) => !c.solo) },
      { label: "Toutes les voies ont un fader effectif ouvert", ok: (m) => m.channels.every((_, i) => effectiveFaderDb(m, i) > FADER_MIN_DB) },
      {
        label: "Les groupes utilisés sont ouverts",
        ok: (m) =>
          m.groups.every((g, i) => !m.channels.some((c) => c.route === `g${i + 1}`) || (!g.mute && g.faderDb > FADER_MIN_DB)),
      },
      { label: "Main LR ouvert", ok: (m) => !m.main.mute && m.main.faderDb > FADER_MIN_DB },
    ],
  },
];
