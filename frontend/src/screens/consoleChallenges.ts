import { DEFAULT_STRIP, FADER_MIN_DB, GEQ_FREQS, type StripState } from "../audio/ChannelStrip";
import { FX_TYPES, type FxType } from "../audio/Fx";
import { effectiveFaderDb, type ChannelState, type FxState, type MixState, type Route } from "../audio/Mixer";
import { TRACK_NAMES } from "../audio/tracks";

const channel = (name: string, route: Route, dcas: boolean[], pan = 0): ChannelState => ({
  name,
  strip: { ...DEFAULT_STRIP, pan },
  route,
  mute: false,
  solo: false,
  dcas,
  sends: [FADER_MIN_DB, FADER_MIN_DB, FADER_MIN_DB, FADER_MIN_DB],
});
const bus = (name: string) => ({ name, faderDb: 0, mute: false, strip: DEFAULT_STRIP });
const fx = (type: FxType): FxState => ({ name: FX_TYPES[type].label, type, params: FX_TYPES[type].defaults, faderDb: 0, mute: false });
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
  groups: [bus("Batterie"), bus("Groupe 2")],
  dcas: [
    { name: "Rythmique", faderDb: 0, mute: false },
    { name: "Harmonie", faderDb: 0, mute: false },
    { name: "DCA 3", faderDb: 0, mute: false },
    { name: "DCA 4", faderDb: 0, mute: false },
  ],
  fx: [fx("hall"), fx("plate"), fx("delay"), fx("chorus")],
  main: bus("Main LR"),
};

/** A flat desk for the user's own tracks: everything to Main LR, no DCA, no pan. */
export const mixFor = (tracks: { name: string; stereo: boolean; pan: number }[], mainDb: number): MixState => ({
  ...INITIAL_MIX,
  channels: tracks.map((t) => ({ ...channel(t.name, "lr", [false, false, false, false], t.pan), stereo: t.stereo })),
  main: { ...INITIAL_MIX.main, faderDb: mainDb },
  groups: [bus("Groupe 1"), bus("Groupe 2")],
  dcas: INITIAL_MIX.dcas.map((d, i) => ({ ...d, name: `DCA ${i + 1}` })),
});

const KICK = 0, SNARE = 1, HAT = 2, BASS = 3, KEYS = 4, LEAD = 5;
const DRUMS = [KICK, SNARE, HAT];
/** Every stem is normalized to this peak (see tracks.ts). */
const TRACK_PEAK_DB = -12;

const between = (v: number, lo: number, hi: number) => v >= lo && v <= hi;
const inPeak = (s: StripState) => TRACK_PEAK_DB + s.trimDb;
/** Theoretical compressor gain reduction on the track's peak, dB. */
const compGr = (s: StripState) => Math.max(0, inPeak(s) - s.comp.thresholdDb) * (1 - 1 / s.comp.ratio);
/** The channel reaches Main LR: fader, mutes, solo, DCAs, its group and Main all open. */
const audible = (m: MixState, i: number) => {
  const c = m.channels[i];
  const open = (b: { mute: boolean; faderDb: number }) => !b.mute && b.faderDb > FADER_MIN_DB;
  const group = c.route === "lr" ? null : m.groups[c.route === "g1" ? 0 : 1];
  return effectiveFaderDb(m, i) > FADER_MIN_DB && (!group || open(group)) && open(m.main);
};
const GEQ_2K5 = GEQ_FREQS.indexOf(2500);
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

/** What Sel opens below the mixer: a channel index, a group, an FX or Main LR. */
export type Sel = number | "main" | `g${number}` | `fx${number}`;

export interface Challenge {
  id: string;
  title: string;
  /** Opened with Sel when the challenge loads. */
  sel: Sel;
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
    id: "kick-eq",
    title: "Un kick qui sonne en carton",
    sel: KICK,
    brief:
      "Quelqu'un a poussé le bas-médium du kick : il sonne en carton et manque de bas. Retire la boue autour de 400 Hz et redonne du poids tout en bas.",
    hint: "Bande LM : creuse de 3 à 9 dB entre 250 et 600 Hz. Bande LF (shelf) : remonte de 2 à 6 dB, réglée entre 40 et 120 Hz. On creuse avant de booster.",
    setup: (m) =>
      editStrip(m, KICK, (s) => ({
        eq: { on: true, bands: s.eq.bands.map((b, i) => (i === 1 ? { ...b, gainDb: 6 } : b)) },
      })),
    criteria: [
      { label: "EQ actif", ok: (m) => m.channels[KICK].strip.eq.on },
      {
        label: "LM creusé de 3 à 9 dB entre 250 et 600 Hz",
        ok: (m) => {
          const b = m.channels[KICK].strip.eq.bands[1];
          return between(b.gainDb, -9, -3) && between(b.freqHz, 250, 600);
        },
      },
      {
        label: "LF remonté de 2 à 6 dB entre 40 et 120 Hz",
        ok: (m) => {
          const b = m.channels[KICK].strip.eq.bands[0];
          return between(b.gainDb, 2, 6) && between(b.freqHz, 40, 120);
        },
      },
    ],
  },
  {
    id: "lead-presence",
    title: "Faire ressortir le lead",
    sel: LEAD,
    brief:
      "Le lead se perd derrière les claviers. Sans monter son fader, fais-lui de la place dans la zone de présence, entre 2 et 5 kHz. Deux écoles : booster le lead, ou creuser les claviers au même endroit.",
    hint: "Bande HM (en cloche) : +2 à +6 dB entre 2 et 5 kHz sur le lead, ou −2 à −6 dB au même endroit sur les claviers. Pense à activer l'EQ de la voie.",
    setup: (m) => m,
    criteria: [
      {
        label: "Présence : HM du lead +2 à +6 dB, ou HM des claviers −2 à −6 dB, entre 2 et 5 kHz",
        ok: (m) =>
          ([[LEAD, 2, 6], [KEYS, -6, -2]] as const).some(([i, lo, hi]) => {
            const s = m.channels[i].strip;
            const b = s.eq.bands[2];
            return s.eq.on && between(b.gainDb, lo, hi) && between(b.freqHz, 2000, 5000);
          }),
      },
      { label: "Fader du lead toujours à 0 dB", ok: (m) => m.channels[LEAD].strip.faderDb === 0 },
    ],
  },
  {
    id: "geq-feedback",
    title: "Larsen dans le retour",
    sel: LEAD,
    brief:
      "Le retour de scène du lead accroche à 2,5 kHz. Sur le GEQ de la voie, coupe cette bande de 6 à 12 dB sans dégrader le reste : les bandes voisines ne doivent pas descendre de plus de 3 dB, les autres restent à plat.",
    hint: "Une seule bande, la bonne : 2,5k. Un GEQ de retour sert à retirer des fréquences précises, pas à refaire le son.",
    setup: (m) => editStrip(m, LEAD, (s) => ({ geq: { ...s.geq, on: true } })),
    criteria: [
      { label: "GEQ actif", ok: (m) => m.channels[LEAD].strip.geq.on },
      { label: "Bande 2,5 kHz coupée de 6 à 12 dB", ok: (m) => between(m.channels[LEAD].strip.geq.gainsDb[GEQ_2K5], -12, -6) },
      {
        label: "Bandes 2k et 3,15k : pas plus de 3 dB de coupe",
        ok: (m) => [GEQ_2K5 - 1, GEQ_2K5 + 1].every((i) => between(m.channels[LEAD].strip.geq.gainsDb[i], -3, 0)),
      },
      {
        label: "Toutes les autres bandes à plat",
        ok: (m) => m.channels[LEAD].strip.geq.gainsDb.every((g, i) => Math.abs(i - GEQ_2K5) <= 1 || g === 0),
      },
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
    id: "snare-gate-hold",
    title: "Gate de caisse claire : le hold",
    sel: SNARE,
    brief:
      "Le gate de la caisse claire hache le son : il se referme avant la fin du coup, il ne reste qu'un clic. Garde le corps de la caisse claire (le coup dure environ 150 ms) tout en coupant entre les coups.",
    hint: "Le hold garde le gate ouvert un moment après le passage sous le seuil : 50 à 200 ms ici. Le release, lui, règle la vitesse de fermeture (50 à 300 ms).",
    setup: (m) =>
      editStrip(m, SNARE, (s) => ({
        gate: { ...s.gate, on: true, thresholdDb: -30, attackSec: 0.001, holdSec: 0.001, releaseSec: 0.005 },
      })),
    criteria: [
      { label: "Gate actif", ok: (m) => m.channels[SNARE].strip.gate.on },
      {
        label: "Seuil entre 6 et 28 dB sous la crête",
        ok: (m) => {
          const s = m.channels[SNARE].strip;
          return between(inPeak(s) - s.gate.thresholdDb, 6, 28);
        },
      },
      { label: "Hold entre 50 et 200 ms", ok: (m) => between(m.channels[SNARE].strip.gate.holdSec, 0.05, 0.2) },
      { label: "Release entre 50 et 300 ms", ok: (m) => between(m.channels[SNARE].strip.gate.releaseSec, 0.05, 0.3) },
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
        ok: (m) => between(compGr(m.channels[SNARE].strip), 3, 8),
      },
      { label: "Attaque entre 5 et 40 ms", ok: (m) => between(m.channels[SNARE].strip.comp.attackSec, 0.005, 0.04) },
      { label: "Release entre 50 et 400 ms", ok: (m) => between(m.channels[SNARE].strip.comp.releaseSec, 0.05, 0.4) },
    ],
  },
  {
    id: "bass-comp",
    title: "Tenir la basse, et rattraper le niveau",
    sel: BASS,
    brief:
      "La basse doit rester stable sous le mix. Compresse-la de 3 à 8 dB, avec une attaque qui laisse passer l'attaque des notes, puis compense la perte de niveau avec le gain de sortie du compresseur.",
    hint: "Réduction ≈ (crête − seuil) × (1 − 1/ratio). Attaque 10 à 40 ms, release 80 à 300 ms. Le gain (makeup) rattrape à peu près la réduction : à 2 dB près.",
    setup: (m) => m,
    criteria: [
      { label: "Compresseur actif", ok: (m) => m.channels[BASS].strip.comp.on },
      { label: "Ratio entre 3:1 et 8:1", ok: (m) => between(m.channels[BASS].strip.comp.ratio, 3, 8) },
      { label: "Réduction théorique de 3 à 8 dB sur la crête", ok: (m) => between(compGr(m.channels[BASS].strip), 3, 8) },
      { label: "Attaque entre 10 et 40 ms", ok: (m) => between(m.channels[BASS].strip.comp.attackSec, 0.01, 0.04) },
      { label: "Release entre 80 et 300 ms", ok: (m) => between(m.channels[BASS].strip.comp.releaseSec, 0.08, 0.3) },
      {
        label: "Gain de sortie à 2 dB près de la réduction",
        ok: (m) => {
          const s = m.channels[BASS].strip;
          return Math.abs(s.comp.makeupDb - compGr(s)) <= 2;
        },
      },
    ],
  },
  {
    id: "bass-limiter",
    title: "Limiteur de sécurité",
    sel: BASS,
    brief:
      "Le bassiste a des pics imprévisibles qui montent à −2 dBFS. Le gain est bon le reste du temps, donc on n'y touche pas : pose un limiteur de sécurité qui ne laisse rien passer au-dessus de −3 dBFS.",
    hint: "Le plafond du limiteur est le niveau maximum en sortie. Entre −6 et −3 dBFS ici, et Trim inchangé à +10 dB.",
    setup: (m) => editStrip(m, BASS, () => ({ trimDb: 10 })),
    criteria: [
      { label: "Limiteur actif", ok: (m) => m.channels[BASS].strip.limiter.on },
      { label: "Plafond entre −6 et −3 dBFS", ok: (m) => between(m.channels[BASS].strip.limiter.ceilingDb, -6, -3) },
      { label: "Trim inchangé (+10 dB)", ok: (m) => m.channels[BASS].strip.trimDb === 10 },
    ],
  },
  {
    id: "stereo-image",
    title: "Construire l'image stéréo",
    sel: KICK,
    brief:
      "Le kick est parti tout à gauche et tout le reste est au centre. Règle les panoramiques : kick, caisse claire et basse au centre ; charleston décalée d'un côté ; claviers et lead de part et d'autre pour ne pas se marcher dessus.",
    hint: "Ce qui porte le grave et le rythme principal reste au centre. Charleston entre 15 et 60 % d'un côté ; claviers et lead d'au moins 15 %, sur des côtés opposés.",
    setup: (m) => editChannels(m, (_, i) => ({ strip: { ...m.channels[i].strip, pan: i === KICK ? -1 : 0 } })),
    criteria: [
      { label: "Kick, caisse claire et basse au centre", ok: (m) => [KICK, SNARE, BASS].every((i) => Math.abs(m.channels[i].strip.pan) <= 0.05) },
      { label: "Charleston décalée de 15 à 60 %", ok: (m) => between(Math.abs(m.channels[HAT].strip.pan), 0.15, 0.6) },
      {
        label: "Claviers et lead sur des côtés opposés (au moins 15 % chacun)",
        ok: (m) => {
          const [k, l] = [m.channels[KEYS].strip.pan, m.channels[LEAD].strip.pan];
          return Math.abs(k) >= 0.15 && Math.abs(l) >= 0.15 && Math.sign(k) !== Math.sign(l);
        },
      },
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
    id: "group-mute",
    title: "Couper la batterie d'un geste",
    sel: KICK,
    brief:
      "Entre deux morceaux, le batteur change de caisse claire. Coupe toute la batterie d'un seul geste, sans toucher aux mutes des voies, et garde basse, claviers et lead dans la salle.",
    hint: "La batterie passe par le groupe 1. Attention : le DCA « Rythmique » contient aussi la basse.",
    setup: (m) => m,
    criteria: [
      { label: "Kick, caisse claire et charleston coupés", ok: (m) => DRUMS.every((i) => !audible(m, i)) },
      { label: "Aucun mute de voie sur la batterie", ok: (m) => DRUMS.every((i) => !m.channels[i].mute) },
      { label: "Basse, claviers et lead s'entendent toujours", ok: (m) => [BASS, KEYS, LEAD].every((i) => audible(m, i)) },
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
  {
    id: "lead-reverb",
    title: "De l'espace sur le lead",
    sel: LEAD,
    brief:
      "Le lead sonne sec, collé aux enceintes. Donne-lui de l'espace avec la reverb Hall (FX 1), par un envoi : la voie garde son son direct, la reverb s'ajoute à côté. Le fader du lead ne bouge pas.",
    hint: "Dans le traitement du Lead, section Envois FX : monte l'envoi FX 1 entre −20 et −6 dB. Sur une vraie table, l'envoi d'effet est post-fader.",
    setup: (m) => m,
    criteria: [
      { label: "Envoi du Lead vers FX 1 entre −20 et −6 dB", ok: (m) => between(m.channels[LEAD].sends[0], -20, -6) },
      { label: "FX 1 est bien une reverb Hall, retour ouvert", ok: (m) => m.fx[0].type === "hall" && !m.fx[0].mute && m.fx[0].faderDb > FADER_MIN_DB },
      { label: "Fader du Lead toujours à 0 dB", ok: (m) => m.channels[LEAD].strip.faderDb === 0 },
      { label: "Le Lead s'entend", ok: (m) => audible(m, LEAD) },
    ],
  },
  {
    id: "main-glue",
    title: "Coller le mix au Main LR",
    sel: "main",
    brief:
      "Le mix manque de cohésion. Mets un compresseur doux sur le Main LR : ratio léger, attaque assez lente pour laisser passer les coups de caisse claire, seuil qui ne travaille que sur les crêtes.",
    hint: "Sel sur le Main LR ouvre son traitement. Un compresseur de bus « colle » avec un ratio de 1,5:1 à 4:1, une attaque d'au moins 10 ms et un seuil entre −30 et −10 dB.",
    setup: (m) => m,
    criteria: [
      { label: "Compresseur du Main LR actif", ok: (m) => m.main.strip.comp.on },
      { label: "Ratio entre 1,5:1 et 4:1", ok: (m) => between(m.main.strip.comp.ratio, 1.5, 4) },
      { label: "Attaque d'au moins 10 ms", ok: (m) => m.main.strip.comp.attackSec >= 0.01 },
      { label: "Seuil entre −30 et −10 dB", ok: (m) => between(m.main.strip.comp.thresholdDb, -30, -10) },
    ],
  },
  {
    id: "bass-opto",
    title: "Une basse régulière à l'opto",
    sel: BASS,
    brief:
      "Le niveau de la basse varie trop d'une note à l'autre. Passe son compresseur sur le modèle OptTronik, en mode Compress, et règle-le pour retirer 3 à 8 dB sur les crêtes.",
    hint: "Le modèle se choisit en haut du compresseur. En mode Compress, l'opto travaille à 3:1 : avec des crêtes à −12 dBFS, un Peak reduction entre −24 et −17 dB donne 3 à 8 dB de réduction.",
    setup: (m) => m,
    criteria: [
      { label: "Compresseur de la basse actif", ok: (m) => m.channels[BASS].strip.comp.on },
      { label: "Modèle OptTronik, mode Compress", ok: (m) => m.channels[BASS].strip.comp.model === "opto" && m.channels[BASS].strip.comp.ratio === 3 },
      { label: "3 à 8 dB de réduction sur les crêtes", ok: (m) => between(compGr(m.channels[BASS].strip), 3, 8) },
    ],
  },
];
